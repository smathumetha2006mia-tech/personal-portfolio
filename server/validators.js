/**
 * Input validation and normalization helpers for API routes.
 */

const ALLOWED_STATUSES = ['Live', 'Open Source', 'In Progress', 'Case Study', 'Archived'];
const ALLOWED_CATEGORIES = ['Full-Stack', 'Frontend', 'Backend', 'Algorithms', 'Data / AI', 'Mobile', 'Tools'];

function cleanString(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function slugify(value) {
  return cleanString(value, 120)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function sanitizeUrl(value) {
  const raw = cleanString(value, 500);
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function parseStringArray(input, maxItems = 15, maxItemLen = 180) {
  if (Array.isArray(input)) {
    return input
      .map((item) => cleanString(String(item), maxItemLen))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => cleanString(String(item), maxItemLen))
            .filter(Boolean)
            .slice(0, maxItems);
        }
      } catch {
        // Fall through to delimiter split
      }
    }
    const separator = trimmed.includes('\n') ? '\n' : ',';
    return trimmed
      .split(separator)
      .map((item) => cleanString(item, maxItemLen))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  return [];
}

function validateProjectPayload(body = {}, { partial = false } = {}) {
  const errors = [];
  const data = {};

  if (!partial || body.title !== undefined) {
    const title = cleanString(body.title, 160);
    if (!title || title.length < 2) {
      errors.push('Project title must be at least 2 characters.');
    } else {
      data.title = title;
    }
  }

  if (body.slug !== undefined || (!partial && data.title)) {
    const slug = slugify(body.slug || data.title || '');
    if (!slug) {
      errors.push('Project slug could not be generated.');
    } else {
      data.slug = slug;
    }
  }

  if (!partial || body.category !== undefined) {
    const category = cleanString(body.category || 'Full-Stack', 60);
    if (!category) {
      errors.push('Project category is required.');
    } else {
      data.category = ALLOWED_CATEGORIES.includes(category) ? category : category;
    }
  }

  if (!partial || body.summary !== undefined) {
    const summary = cleanString(body.summary, 600);
    if (!summary || summary.length < 10) {
      errors.push('Summary must be at least 10 characters.');
    } else {
      data.summary = summary;
    }
  }

  if (!partial || body.description !== undefined) {
    const description = cleanString(body.description || body.summary || '', 4000);
    if (!description || description.length < 10) {
      errors.push('Description must be at least 10 characters.');
    } else {
      data.description = description;
    }
  }

  if (!partial || body.tech_stack !== undefined) {
    data.tech_stack = parseStringArray(body.tech_stack, 16, 40);
  }

  if (!partial || body.highlights !== undefined) {
    data.highlights = parseStringArray(body.highlights, 10, 240);
  }

  for (const field of ['image_url', 'live_url', 'repo_url']) {
    if (!partial || body[field] !== undefined) {
      const url = sanitizeUrl(body[field] || '');
      if (url === null) {
        errors.push(`${field} must be a valid http(s) URL or relative path.`);
      } else {
        data[field] = url;
      }
    }
  }

  if (!partial || body.year !== undefined) {
    data.year = cleanString(body.year || String(new Date().getFullYear()), 20) || '2026';
  }

  if (!partial || body.status !== undefined) {
    const status = cleanString(body.status || 'Live', 40);
    data.status = ALLOWED_STATUSES.includes(status) ? status : 'Live';
  }

  if (!partial || body.featured !== undefined) {
    data.featured = Boolean(body.featured);
  }

  if (!partial || body.sort_order !== undefined) {
    const parsedOrder = Number.parseInt(body.sort_order, 10);
    data.sort_order = Number.isFinite(parsedOrder) ? parsedOrder : 0;
  }

  return { valid: errors.length === 0, errors, data };
}

function validateSkillPayload(body = {}, { partial = false } = {}) {
  const errors = [];
  const data = {};

  if (!partial || body.name !== undefined) {
    const name = cleanString(body.name, 100);
    if (!name) errors.push('Skill name is required.');
    else data.name = name;
  }

  if (!partial || body.category !== undefined) {
    const category = cleanString(body.category, 80);
    if (!category) errors.push('Skill category is required.');
    else data.category = category;
  }

  if (!partial || body.level !== undefined) {
    const level = Number.parseInt(body.level, 10);
    if (!Number.isFinite(level) || level < 0 || level > 100) {
      errors.push('Skill level must be a number between 0 and 100.');
    } else {
      data.level = level;
    }
  }

  if (!partial || body.sort_order !== undefined) {
    const order = Number.parseInt(body.sort_order, 10);
    data.sort_order = Number.isFinite(order) ? order : 0;
  }

  return { valid: errors.length === 0, errors, data };
}

function validateMessagePayload(body = {}) {
  const errors = [];
  const name = cleanString(body.name, 120);
  const email = cleanString(body.email, 200);
  const subject = cleanString(body.subject || 'Portfolio Inquiry', 200) || 'Portfolio Inquiry';
  const messageBody = cleanString(body.body || body.message || '', 4000);

  if (!name || name.length < 2) {
    errors.push('Please enter your name (at least 2 characters).');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!email || !emailRegex.test(email)) {
    errors.push('Please enter a valid email address.');
  }

  if (!messageBody || messageBody.length < 10) {
    errors.push('Please enter a message (at least 10 characters).');
  }

  return {
    valid: errors.length === 0,
    errors,
    data: { name, email, subject, body: messageBody }
  };
}

module.exports = {
  ALLOWED_STATUSES,
  ALLOWED_CATEGORIES,
  cleanString,
  slugify,
  sanitizeUrl,
  parseStringArray,
  validateProjectPayload,
  validateSkillPayload,
  validateMessagePayload
};
