const crypto = require('crypto');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const profile = require('./profile');
const db = require('./db');
const {
  validateProjectPayload,
  validateSkillPayload,
  validateMessagePayload
} = require('./validators');

function sha256(str) {
  return crypto.createHash('sha256').update(String(str)).digest();
}

function getConfiguredAdminToken() {
  const token = (process.env.ADMIN_TOKEN || '').trim();
  if (token) return token;
  if (process.env.NODE_ENV === 'production') return '';
  return 'admin123'; // Local dev convenience only — set ADMIN_TOKEN in production!
}

function extractAdminToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const headerToken = req.headers['x-admin-token'];
  return typeof headerToken === 'string' ? headerToken.trim() : '';
}

function isTokenValid(provided) {
  const expected = getConfiguredAdminToken();
  if (!expected || !provided) return false;
  return crypto.timingSafeEqual(sha256(provided), sha256(expected));
}

function requireAdmin(req, res, next) {
  const expected = getConfiguredAdminToken();
  if (!expected) {
    return res.status(503).json({
      error: 'Admin access is disabled until ADMIN_TOKEN is configured in environment variables.'
    });
  }
  const provided = extractAdminToken(req);
  if (!isTokenValid(provided)) {
    return res.status(401).json({ error: 'Unauthorized. Please provide a valid admin token.' });
  }
  return next();
}

function parsePositiveId(raw) {
  if (!/^\d+$/.test(String(raw))) return null;
  const num = Number.parseInt(String(raw), 10);
  return num > 0 ? num : null;
}

function isUniqueConstraintError(err) {
  const msg = String(err && err.message ? err.message : '');
  return err && (err.code === '23505' || msg.includes('UNIQUE constraint failed'));
}

function createApp({ serveStatic = true } = {}) {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"]
        }
      },
      crossOriginEmbedderPolicy: false
    })
  );

  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: allowedOrigins.length ? allowedOrigins : true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
    })
  );

  app.use(express.json({ limit: '250kb' }));

  // Ensure DB is initialized before every API request (safe for Vercel cold starts)
  app.use('/api', async (req, res, next) => {
    try {
      await db.initDatabase();
      next();
    } catch (err) {
      console.error('[db] Initialization error:', err);
      res.status(500).json({ error: 'Database connection failed.' });
    }
  });

  const messageLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many messages sent. Please wait a few minutes and try again.' }
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again later.' }
  });

  // -------------------------------------------------------------------------
  // Health & Profile
  // -------------------------------------------------------------------------
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      database: db.getDbStatus(),
      timestamp: new Date().toISOString()
    });
  });

  app.get('/api/profile', (req, res) => {
    res.json(profile);
  });

  // -------------------------------------------------------------------------
  // Admin Auth Check
  // -------------------------------------------------------------------------
  app.post('/api/admin/verify', authLimiter, (req, res) => {
    const expected = getConfiguredAdminToken();
    if (!expected) {
      return res.status(503).json({
        error: 'ADMIN_TOKEN is not configured on the server.'
      });
    }
    const provided = (req.body && typeof req.body.token === 'string' ? req.body.token : '').trim() || extractAdminToken(req);
    if (!isTokenValid(provided)) {
      return res.status(401).json({ error: 'Invalid admin token.' });
    }
    return res.json({
      authenticated: true,
      database: db.getDbStatus(),
      usingDefaultDevToken: !process.env.ADMIN_TOKEN && process.env.NODE_ENV !== 'production'
    });
  });

  // -------------------------------------------------------------------------
  // Projects CRUD
  // -------------------------------------------------------------------------
  app.get('/api/projects', async (req, res, next) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const featured = req.query.featured === 'true' ? true : undefined;
      const projects = await db.listProjects({ category, featured, search });
      res.json({ projects, count: projects.length });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/projects/:idOrSlug', async (req, res, next) => {
    try {
      const project = await db.getProjectByIdOrSlug(req.params.idOrSlug);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }
      return res.json({ project });
    } catch (err) {
      return next(err);
    }
  });

  app.post('/api/projects', requireAdmin, async (req, res, next) => {
    try {
      const { valid, errors, data } = validateProjectPayload(req.body);
      if (!valid) {
        return res.status(400).json({ error: errors[0], details: errors });
      }
      const created = await db.createProject(data);
      return res.status(201).json({ project: created });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'A project with that slug already exists.' });
      }
      return next(err);
    }
  });

  app.put('/api/projects/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid project ID.' });

      const { valid, errors, data } = validateProjectPayload(req.body, { partial: true });
      if (!valid) {
        return res.status(400).json({ error: errors[0], details: errors });
      }
      const updated = await db.updateProject(id, data);
      if (!updated) return res.status(404).json({ error: 'Project not found.' });
      return res.json({ project: updated });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'Another project already uses that slug.' });
      }
      return next(err);
    }
  });

  app.delete('/api/projects/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid project ID.' });

      const deleted = await db.deleteProject(id);
      if (!deleted) return res.status(404).json({ error: 'Project not found.' });
      return res.json({ deleted: true, id });
    } catch (err) {
      return next(err);
    }
  });

  // -------------------------------------------------------------------------
  // Skills CRUD
  // -------------------------------------------------------------------------
  app.get('/api/skills', async (req, res, next) => {
    try {
      const skills = await db.listSkills();
      const grouped = {};
      for (const skill of skills) {
        if (!grouped[skill.category]) grouped[skill.category] = [];
        grouped[skill.category].push(skill);
      }
      res.json({ skills, grouped });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/skills', requireAdmin, async (req, res, next) => {
    try {
      const { valid, errors, data } = validateSkillPayload(req.body);
      if (!valid) {
        return res.status(400).json({ error: errors[0], details: errors });
      }
      const created = await db.createSkill(data);
      return res.status(201).json({ skill: created });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'That skill already exists in this category.' });
      }
      return next(err);
    }
  });

  app.put('/api/skills/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid skill ID.' });

      const { valid, errors, data } = validateSkillPayload(req.body, { partial: true });
      if (!valid) {
        return res.status(400).json({ error: errors[0], details: errors });
      }
      const updated = await db.updateSkill(id, data);
      if (!updated) return res.status(404).json({ error: 'Skill not found.' });
      return res.json({ skill: updated });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(409).json({ error: 'That skill already exists in this category.' });
      }
      return next(err);
    }
  });

  app.delete('/api/skills/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid skill ID.' });

      const deleted = await db.deleteSkill(id);
      if (!deleted) return res.status(404).json({ error: 'Skill not found.' });
      return res.json({ deleted: true, id });
    } catch (err) {
      return next(err);
    }
  });

  // -------------------------------------------------------------------------
  // Contact Messages
  // -------------------------------------------------------------------------
  app.post('/api/messages', messageLimiter, async (req, res, next) => {
    try {
      const { valid, errors, data } = validateMessagePayload(req.body);
      if (!valid) {
        return res.status(400).json({ error: errors[0], details: errors });
      }
      const saved = await db.createMessage(data);
      return res.status(201).json({
        sent: true,
        id: saved.id,
        message: 'Thanks for reaching out! Your message has been saved.'
      });
    } catch (err) {
      return next(err);
    }
  });

  app.get('/api/messages', requireAdmin, async (req, res, next) => {
    try {
      const messages = await db.listMessages();
      const unreadCount = messages.filter((m) => !m.is_read).length;
      res.json({ messages, unreadCount });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/messages/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid message ID.' });

      const isRead = Boolean(req.body && req.body.is_read);
      const updated = await db.setMessageRead(id, isRead);
      if (!updated) return res.status(404).json({ error: 'Message not found.' });
      return res.json({ message: updated });
    } catch (err) {
      return next(err);
    }
  });

  app.delete('/api/messages/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid message ID.' });

      const deleted = await db.deleteMessage(id);
      if (!deleted) return res.status(404).json({ error: 'Message not found.' });
      return res.json({ deleted: true, id });
    } catch (err) {
      return next(err);
    }
  });

  // Unknown API route handler
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve static frontend files (used in local dev; Vercel serves /public natively)
  if (serveStatic) {
    const publicDir = path.join(__dirname, '..', 'public');
    app.use(express.static(publicDir));
    app.get('/admin', (req, res) => {
      res.sendFile(path.join(publicDir, 'admin.html'));
    });
    app.get('*', (req, res) => {
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  // Centralized error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error('[server] Unhandled error:', err);
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    return res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}

module.exports = { createApp };
