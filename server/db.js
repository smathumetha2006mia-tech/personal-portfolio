/**
 * Dual-driver Database Layer: PostgreSQL (primary) + SQLite/sql.js (local fallback)
 * -------------------------------------------------------------------------------
 * - When DATABASE_URL (or POSTGRES_URL) is configured, connects via `pg.Pool`.
 *   Works seamlessly with local PostgreSQL, Supabase, Neon, and Vercel Postgres.
 * - Otherwise uses pure-JS SQLite (`sql.js`) persisted to `data/portfolio.sqlite`
 *   (or in-memory if the filesystem is read-only). Zero native C++ build tools needed.
 */

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { seedProjects, seedSkills } = require('./seedData');

const CONNECTION_STRING = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
const SQLITE_DIR = path.join(__dirname, '..', 'data');
const SQLITE_FILE = path.join(SQLITE_DIR, 'portfolio.sqlite');

let driver = null; // 'postgresql' | 'sqlite'
let pgPool = null;
let sqliteDb = null;
let sqlitePersistEnabled = true;
let initPromise = null;

function shouldUseSsl(connString) {
  if (process.env.DB_SSL === 'false') return false;
  if (process.env.DB_SSL === 'true') return { rejectUnauthorized: false };
  const isLocal =
    connString.includes('localhost') ||
    connString.includes('127.0.0.1') ||
    connString.includes('sslmode=disable');
  return isLocal ? false : { rejectUnauthorized: false };
}

function safeParseArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeProject(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    slug: row.slug,
    title: row.title,
    category: row.category,
    summary: row.summary,
    description: row.description,
    tech_stack: safeParseArray(row.tech_stack),
    highlights: safeParseArray(row.highlights),
    image_url: row.image_url || '',
    live_url: row.live_url || '',
    repo_url: row.repo_url || '',
    year: row.year || '2026',
    status: row.status || 'Live',
    featured: Boolean(row.featured === true || row.featured === 1 || row.featured === '1'),
    sort_order: Number(row.sort_order || 0),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

function normalizeSkill(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    category: row.category,
    level: Number(row.level || 80),
    sort_order: Number(row.sort_order || 0),
    created_at: row.created_at
  };
}

function normalizeMessage(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    subject: row.subject,
    body: row.body,
    is_read: Boolean(row.is_read === true || row.is_read === 1 || row.is_read === '1'),
    created_at: row.created_at
  };
}

function saveSqlite() {
  if (driver !== 'sqlite' || !sqliteDb || !sqlitePersistEnabled) return;
  try {
    if (!fs.existsSync(SQLITE_DIR)) {
      fs.mkdirSync(SQLITE_DIR, { recursive: true });
    }
    const data = sqliteDb.export();
    fs.writeFileSync(SQLITE_FILE, Buffer.from(data));
  } catch (err) {
    // Graceful fallback for read-only serverless filesystems
    sqlitePersistEnabled = false;
    console.warn('[db] SQLite disk persistence unavailable, continuing in-memory:', err.message);
  }
}

function sqliteQueryAll(sql, params = []) {
  const stmt = sqliteDb.prepare(sql);
  try {
    stmt.bind(params.map((p) => (p === undefined ? null : p)));
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function sqliteQueryOne(sql, params = []) {
  const rows = sqliteQueryAll(sql, params);
  return rows[0] || null;
}

function sqliteRun(sql, params = []) {
  sqliteDb.run(
    sql,
    params.map((p) => (p === undefined ? null : p))
  );
  const changed = sqliteDb.getRowsModified();
  const lastRow = sqliteQueryOne('SELECT last_insert_rowid() AS id');
  saveSqlite();
  return { changes: changed, lastId: lastRow ? Number(lastRow.id) : null };
}

function pgToSqlite(sql, params) {
  const expandedParams = [];
  const sqliteSql = sql.replace(/\$(\d+)/g, (_, numStr) => {
    const idx = Number.parseInt(numStr, 10) - 1;
    const val = params[idx];
    if (typeof val === 'boolean') expandedParams.push(val ? 1 : 0);
    else expandedParams.push(val === undefined ? null : val);
    return '?';
  });
  return { sqliteSql, expandedParams };
}

async function queryAll(sql, params = []) {
  if (driver === 'postgresql') {
    const result = await pgPool.query(sql, params);
    return result.rows;
  }
  const { sqliteSql, expandedParams } = pgToSqlite(sql, params);
  return sqliteQueryAll(sqliteSql, expandedParams);
}

async function queryOne(sql, params = []) {
  const rows = await queryAll(sql, params);
  return rows[0] || null;
}

async function initSchema() {
  if (driver === 'postgresql') {
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS projects (
        id SERIAL PRIMARY KEY,
        slug VARCHAR(120) UNIQUE NOT NULL,
        title VARCHAR(160) NOT NULL,
        category VARCHAR(60) NOT NULL DEFAULT 'Full-Stack',
        summary TEXT NOT NULL,
        description TEXT NOT NULL,
        tech_stack TEXT NOT NULL DEFAULT '[]',
        highlights TEXT NOT NULL DEFAULT '[]',
        image_url VARCHAR(500),
        live_url VARCHAR(500),
        repo_url VARCHAR(500),
        year VARCHAR(20) DEFAULT '2026',
        status VARCHAR(40) NOT NULL DEFAULT 'Live',
        featured BOOLEAN NOT NULL DEFAULT FALSE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS skills (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        category VARCHAR(80) NOT NULL,
        level INTEGER NOT NULL DEFAULT 80 CHECK (level >= 0 AND level <= 100),
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (name, category)
      );

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(200) NOT NULL,
        subject VARCHAR(200) NOT NULL DEFAULT 'Portfolio Inquiry',
        body TEXT NOT NULL,
        is_read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } else {
    sqliteDb.run(`
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Full-Stack',
        summary TEXT NOT NULL,
        description TEXT NOT NULL,
        tech_stack TEXT NOT NULL DEFAULT '[]',
        highlights TEXT NOT NULL DEFAULT '[]',
        image_url TEXT,
        live_url TEXT,
        repo_url TEXT,
        year TEXT DEFAULT '2026',
        status TEXT NOT NULL DEFAULT 'Live',
        featured INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS skills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 80 CHECK (level >= 0 AND level <= 100),
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (name, category)
      );

      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        subject TEXT NOT NULL DEFAULT 'Portfolio Inquiry',
        body TEXT NOT NULL,
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    saveSqlite();
  }
}

async function seedIfEmpty({ force = false } = {}) {
  const projectCountRow = await queryOne('SELECT COUNT(*) AS count FROM projects');
  const projectCount = Number(projectCountRow ? projectCountRow.count : 0);

  if (force || projectCount === 0) {
    for (const p of seedProjects) {
      if (driver === 'postgresql') {
        await pgPool.query(
          `INSERT INTO projects (
            slug, title, category, summary, description, tech_stack, highlights,
            image_url, live_url, repo_url, year, status, featured, sort_order
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
          ON CONFLICT (slug) DO NOTHING`,
          [
            p.slug,
            p.title,
            p.category,
            p.summary,
            p.description,
            JSON.stringify(p.tech_stack),
            JSON.stringify(p.highlights),
            p.image_url,
            p.live_url,
            p.repo_url,
            p.year,
            p.status,
            p.featured,
            p.sort_order
          ]
        );
      } else {
        sqliteRun(
          `INSERT OR IGNORE INTO projects (
            slug, title, category, summary, description, tech_stack, highlights,
            image_url, live_url, repo_url, year, status, featured, sort_order
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            p.slug,
            p.title,
            p.category,
            p.summary,
            p.description,
            JSON.stringify(p.tech_stack),
            JSON.stringify(p.highlights),
            p.image_url,
            p.live_url,
            p.repo_url,
            p.year,
            p.status,
            p.featured ? 1 : 0,
            p.sort_order
          ]
        );
      }
    }
  }

  const skillCountRow = await queryOne('SELECT COUNT(*) AS count FROM skills');
  const skillCount = Number(skillCountRow ? skillCountRow.count : 0);

  if (force || skillCount === 0) {
    for (const s of seedSkills) {
      if (driver === 'postgresql') {
        await pgPool.query(
          `INSERT INTO skills (name, category, level, sort_order)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (name, category) DO NOTHING`,
          [s.name, s.category, s.level, s.sort_order]
        );
      } else {
        sqliteRun(
          `INSERT OR IGNORE INTO skills (name, category, level, sort_order)
           VALUES (?, ?, ?, ?)`,
          [s.name, s.category, s.level, s.sort_order]
        );
      }
    }
  }
}

async function initDatabase() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (CONNECTION_STRING) {
      driver = 'postgresql';
      pgPool = new Pool({
        connectionString: CONNECTION_STRING,
        ssl: shouldUseSsl(CONNECTION_STRING),
        max: 5,
        idleTimeoutMillis: 30000
      });
      await pgPool.query('SELECT 1');
      console.log('[db] Connected to PostgreSQL.');
    } else {
      driver = 'sqlite';
      const initSqlJs = require('sql.js');
      const SQL = await initSqlJs();
      if (fs.existsSync(SQLITE_FILE)) {
        const fileBuffer = fs.readFileSync(SQLITE_FILE);
        sqliteDb = new SQL.Database(fileBuffer);
      } else {
        sqliteDb = new SQL.Database();
      }
      console.log('[db] DATABASE_URL not set — using local SQLite fallback (data/portfolio.sqlite).');
    }

    await initSchema();
    await seedIfEmpty();
    return { driver, persisted: driver === 'postgresql' || sqlitePersistEnabled };
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

function getDbStatus() {
  return {
    engine: driver || 'uninitialized',
    persisted: driver === 'postgresql' || (driver === 'sqlite' && sqlitePersistEnabled)
  };
}

// ---------------------------------------------------------------------------
// Projects repository
// ---------------------------------------------------------------------------
async function listProjects({ category, featured, search } = {}) {
  const conditions = [];
  const params = [];

  if (category && category !== 'All') {
    params.push(category);
    conditions.push(`LOWER(category) = LOWER($${params.length})`);
  }

  if (featured === true) {
    conditions.push(driver === 'postgresql' ? 'featured = TRUE' : 'featured = 1');
  }

  if (search && search.trim()) {
    const pattern = `%${search.trim().toLowerCase()}%`;
    params.push(pattern, pattern, pattern, pattern);
    const n = params.length;
    conditions.push(
      `(LOWER(title) LIKE $${n - 3} OR LOWER(summary) LIKE $${n - 2} OR LOWER(description) LIKE $${n - 1} OR LOWER(tech_stack) LIKE $${n})`
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `SELECT * FROM projects ${where} ORDER BY sort_order ASC, id DESC`;
  const rows = await queryAll(sql, params);
  return rows.map(normalizeProject);
}

async function getProjectByIdOrSlug(idOrSlug) {
  const isNumeric = /^\d+$/.test(String(idOrSlug));
  const sql = isNumeric
    ? 'SELECT * FROM projects WHERE id = $1'
    : 'SELECT * FROM projects WHERE slug = $1';
  const row = await queryOne(sql, [isNumeric ? Number(idOrSlug) : String(idOrSlug)]);
  return normalizeProject(row);
}

async function createProject(data) {
  const params = [
    data.slug,
    data.title,
    data.category,
    data.summary,
    data.description,
    JSON.stringify(data.tech_stack || []),
    JSON.stringify(data.highlights || []),
    data.image_url || '',
    data.live_url || '',
    data.repo_url || '',
    data.year || '2026',
    data.status || 'Live',
    Boolean(data.featured),
    Number(data.sort_order || 0)
  ];

  if (driver === 'postgresql') {
    const row = await queryOne(
      `INSERT INTO projects (
        slug, title, category, summary, description, tech_stack, highlights,
        image_url, live_url, repo_url, year, status, featured, sort_order
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      RETURNING *`,
      params
    );
    return normalizeProject(row);
  }

  const sqliteParams = params.slice();
  sqliteParams[12] = data.featured ? 1 : 0;
  const { lastId } = sqliteRun(
    `INSERT INTO projects (
      slug, title, category, summary, description, tech_stack, highlights,
      image_url, live_url, repo_url, year, status, featured, sort_order
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    sqliteParams
  );
  return getProjectByIdOrSlug(lastId);
}

async function updateProject(id, data) {
  const existing = await getProjectByIdOrSlug(id);
  if (!existing) return null;

  const merged = {
    slug: data.slug !== undefined ? data.slug : existing.slug,
    title: data.title !== undefined ? data.title : existing.title,
    category: data.category !== undefined ? data.category : existing.category,
    summary: data.summary !== undefined ? data.summary : existing.summary,
    description: data.description !== undefined ? data.description : existing.description,
    tech_stack: data.tech_stack !== undefined ? data.tech_stack : existing.tech_stack,
    highlights: data.highlights !== undefined ? data.highlights : existing.highlights,
    image_url: data.image_url !== undefined ? data.image_url : existing.image_url,
    live_url: data.live_url !== undefined ? data.live_url : existing.live_url,
    repo_url: data.repo_url !== undefined ? data.repo_url : existing.repo_url,
    year: data.year !== undefined ? data.year : existing.year,
    status: data.status !== undefined ? data.status : existing.status,
    featured: data.featured !== undefined ? Boolean(data.featured) : existing.featured,
    sort_order: data.sort_order !== undefined ? Number(data.sort_order) : existing.sort_order
  };

  if (driver === 'postgresql') {
    const row = await queryOne(
      `UPDATE projects SET
        slug = $1, title = $2, category = $3, summary = $4, description = $5,
        tech_stack = $6, highlights = $7, image_url = $8, live_url = $9, repo_url = $10,
        year = $11, status = $12, featured = $13, sort_order = $14, updated_at = NOW()
      WHERE id = $15
      RETURNING *`,
      [
        merged.slug,
        merged.title,
        merged.category,
        merged.summary,
        merged.description,
        JSON.stringify(merged.tech_stack),
        JSON.stringify(merged.highlights),
        merged.image_url,
        merged.live_url,
        merged.repo_url,
        merged.year,
        merged.status,
        merged.featured,
        merged.sort_order,
        existing.id
      ]
    );
    return normalizeProject(row);
  }

  sqliteRun(
    `UPDATE projects SET
      slug = ?, title = ?, category = ?, summary = ?, description = ?,
      tech_stack = ?, highlights = ?, image_url = ?, live_url = ?, repo_url = ?,
      year = ?, status = ?, featured = ?, sort_order = ?, updated_at = datetime('now')
    WHERE id = ?`,
    [
      merged.slug,
      merged.title,
      merged.category,
      merged.summary,
      merged.description,
      JSON.stringify(merged.tech_stack),
      JSON.stringify(merged.highlights),
      merged.image_url,
      merged.live_url,
      merged.repo_url,
      merged.year,
      merged.status,
      merged.featured ? 1 : 0,
      merged.sort_order,
      existing.id
    ]
  );
  return getProjectByIdOrSlug(existing.id);
}

async function deleteProject(id) {
  if (driver === 'postgresql') {
    const result = await pgPool.query('DELETE FROM projects WHERE id = $1', [Number(id)]);
    return result.rowCount > 0;
  }
  const { changes } = sqliteRun('DELETE FROM projects WHERE id = ?', [Number(id)]);
  return changes > 0;
}

// ---------------------------------------------------------------------------
// Skills repository
// ---------------------------------------------------------------------------
async function listSkills() {
  const rows = await queryAll(
    'SELECT * FROM skills ORDER BY category ASC, sort_order ASC, id ASC'
  );
  return rows.map(normalizeSkill);
}

async function createSkill(data) {
  if (driver === 'postgresql') {
    const row = await queryOne(
      `INSERT INTO skills (name, category, level, sort_order)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [data.name, data.category, data.level, data.sort_order || 0]
    );
    return normalizeSkill(row);
  }

  const { lastId } = sqliteRun(
    'INSERT INTO skills (name, category, level, sort_order) VALUES (?, ?, ?, ?)',
    [data.name, data.category, data.level, data.sort_order || 0]
  );
  const row = await queryOne('SELECT * FROM skills WHERE id = $1', [lastId]);
  return normalizeSkill(row);
}

async function updateSkill(id, data) {
  const existing = await queryOne('SELECT * FROM skills WHERE id = $1', [Number(id)]);
  if (!existing) return null;

  const merged = {
    name: data.name !== undefined ? data.name : existing.name,
    category: data.category !== undefined ? data.category : existing.category,
    level: data.level !== undefined ? data.level : existing.level,
    sort_order: data.sort_order !== undefined ? data.sort_order : existing.sort_order
  };

  if (driver === 'postgresql') {
    const row = await queryOne(
      `UPDATE skills SET name = $1, category = $2, level = $3, sort_order = $4
       WHERE id = $5 RETURNING *`,
      [merged.name, merged.category, merged.level, merged.sort_order, Number(id)]
    );
    return normalizeSkill(row);
  }

  sqliteRun(
    'UPDATE skills SET name = ?, category = ?, level = ?, sort_order = ? WHERE id = ?',
    [merged.name, merged.category, merged.level, merged.sort_order, Number(id)]
  );
  const row = await queryOne('SELECT * FROM skills WHERE id = $1', [Number(id)]);
  return normalizeSkill(row);
}

async function deleteSkill(id) {
  if (driver === 'postgresql') {
    const result = await pgPool.query('DELETE FROM skills WHERE id = $1', [Number(id)]);
    return result.rowCount > 0;
  }
  const { changes } = sqliteRun('DELETE FROM skills WHERE id = ?', [Number(id)]);
  return changes > 0;
}

// ---------------------------------------------------------------------------
// Messages repository
// ---------------------------------------------------------------------------
async function createMessage(data) {
  if (driver === 'postgresql') {
    const row = await queryOne(
      `INSERT INTO messages (name, email, subject, body)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [data.name, data.email, data.subject, data.body]
    );
    return normalizeMessage(row);
  }

  const { lastId } = sqliteRun(
    'INSERT INTO messages (name, email, subject, body) VALUES (?, ?, ?, ?)',
    [data.name, data.email, data.subject, data.body]
  );
  const row = await queryOne('SELECT * FROM messages WHERE id = $1', [lastId]);
  return normalizeMessage(row);
}

async function listMessages() {
  const rows = await queryAll('SELECT * FROM messages ORDER BY created_at DESC, id DESC');
  return rows.map(normalizeMessage);
}

async function setMessageRead(id, isRead) {
  if (driver === 'postgresql') {
    const row = await queryOne(
      'UPDATE messages SET is_read = $1 WHERE id = $2 RETURNING *',
      [Boolean(isRead), Number(id)]
    );
    return normalizeMessage(row);
  }

  const { changes } = sqliteRun('UPDATE messages SET is_read = ? WHERE id = ?', [
    isRead ? 1 : 0,
    Number(id)
  ]);
  if (changes === 0) return null;
  const row = await queryOne('SELECT * FROM messages WHERE id = $1', [Number(id)]);
  return normalizeMessage(row);
}

async function deleteMessage(id) {
  if (driver === 'postgresql') {
    const result = await pgPool.query('DELETE FROM messages WHERE id = $1', [Number(id)]);
    return result.rowCount > 0;
  }
  const { changes } = sqliteRun('DELETE FROM messages WHERE id = ?', [Number(id)]);
  return changes > 0;
}

async function closeDatabase() {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  if (sqliteDb) {
    saveSqlite();
    sqliteDb.close();
    sqliteDb = null;
  }
  initPromise = null;
}

module.exports = {
  initDatabase,
  seedIfEmpty,
  getDbStatus,
  listProjects,
  getProjectByIdOrSlug,
  createProject,
  updateProject,
  deleteProject,
  listSkills,
  createSkill,
  updateSkill,
  deleteSkill,
  createMessage,
  listMessages,
  setMessageRead,
  deleteMessage,
  closeDatabase
};
