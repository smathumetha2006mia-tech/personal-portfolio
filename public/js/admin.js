(function () {
  const TOKEN_KEY = 'portfolio-admin-token';
  let token = window.sessionStorage.getItem(TOKEN_KEY) || '';
  let toastTimer = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function formatDate(raw) {
    if (!raw) return '';
    const normalized = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
      ? `${raw.replace(' ', 'T')}Z`
      : raw;
    const d = new Date(normalized);
    return Number.isNaN(d.getTime()) ? String(raw) : d.toLocaleString();
  }

  function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.className = isError ? 'toast error' : 'toast';
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 3200);
  }

  async function apiRequest(url, options = {}) {
    const headers = Object.assign(
      { 'Content-Type': 'application/json' },
      options.headers || {}
    );
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(url, Object.assign({}, options, { headers }));
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      signOut();
      throw new Error(data.error || 'Session expired. Please sign in again.');
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status}).`);
    }
    return data;
  }

  function showLogin(errorMsg) {
    document.getElementById('login-view').classList.remove('hidden');
    document.getElementById('dashboard-view').classList.add('hidden');
    document.getElementById('logout-btn').classList.add('hidden');
    const errEl = document.getElementById('login-error');
    if (errorMsg) {
      errEl.textContent = errorMsg;
      errEl.classList.remove('hidden');
    } else {
      errEl.classList.add('hidden');
    }
  }

  function showDashboard(meta) {
    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('dashboard-view').classList.remove('hidden');
    document.getElementById('logout-btn').classList.remove('hidden');

    const dbMeta = document.getElementById('admin-db-meta');
    if (dbMeta && meta && meta.database) {
      dbMeta.textContent = `Connected to ${meta.database.engine.toUpperCase()}${meta.database.persisted ? ' (persistent)' : ' (in-memory)'}.`;
    }

    const devBanner = document.getElementById('dev-token-banner');
    if (devBanner) {
      devBanner.classList.toggle('hidden', !(meta && meta.usingDefaultDevToken));
    }

    refreshAll();
  }

  function signOut() {
    token = '';
    window.sessionStorage.removeItem(TOKEN_KEY);
    showLogin('');
  }

  async function verifyAndEnter(candidateToken) {
    token = candidateToken;
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: candidateToken })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        token = '';
        window.sessionStorage.removeItem(TOKEN_KEY);
        showLogin(data.error || 'Invalid admin token.');
        return;
      }
      window.sessionStorage.setItem(TOKEN_KEY, candidateToken);
      showDashboard(data);
    } catch {
      token = '';
      showLogin('Could not connect to /api/admin/verify. Is the Express server running?');
    }
  }

  // -------------------------------------------------------------------------
  // Tabs
  // -------------------------------------------------------------------------
  function setupTabs() {
    const buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        ['projects', 'skills', 'messages'].forEach((name) => {
          const panel = document.getElementById(`tab-${name}`);
          if (panel) panel.classList.toggle('hidden', name !== target);
        });
      });
    });
  }

  // -------------------------------------------------------------------------
  // Projects CRUD
  // -------------------------------------------------------------------------
  function resetProjectForm() {
    document.getElementById('project-form').reset();
    document.getElementById('project-id').value = '';
    document.getElementById('proj-year').value = String(new Date().getFullYear());
    document.getElementById('proj-order').value = '0';
    document.getElementById('project-form-title').textContent = 'Add New Project';
    document.getElementById('project-save-btn').textContent = 'Save Project';
    document.getElementById('project-cancel-btn').classList.add('hidden');
  }

  function populateProjectForm(p) {
    document.getElementById('project-id').value = p.id;
    document.getElementById('proj-title').value = p.title;
    document.getElementById('proj-category').value = p.category;
    document.getElementById('proj-status').value = p.status || 'Live';
    document.getElementById('proj-year').value = p.year || '2026';
    document.getElementById('proj-order').value = p.sort_order || 0;
    document.getElementById('proj-summary').value = p.summary || '';
    document.getElementById('proj-description').value = p.description || '';
    document.getElementById('proj-tech').value = (p.tech_stack || []).join(', ');
    document.getElementById('proj-highlights').value = (p.highlights || []).join('\n');
    document.getElementById('proj-image').value = p.image_url || '';
    document.getElementById('proj-live').value = p.live_url || '';
    document.getElementById('proj-repo').value = p.repo_url || '';
    document.getElementById('proj-featured').checked = Boolean(p.featured);
    document.getElementById('project-form-title').textContent = `Edit: ${p.title}`;
    document.getElementById('project-save-btn').textContent = 'Update Project';
    document.getElementById('project-cancel-btn').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function loadProjects() {
    const list = document.getElementById('admin-projects-list');
    try {
      const data = await apiRequest('/api/projects');
      list.textContent = '';
      if (!data.projects.length) {
        list.appendChild(el('p', 'admin-row-desc', 'No projects yet. Add one using the form.'));
        return;
      }

      data.projects.forEach((p) => {
        const row = el('div', 'admin-row');
        const info = el('div');
        info.appendChild(el('div', 'admin-row-title', p.title));
        info.appendChild(
          el(
            'div',
            'admin-row-meta',
            `${p.category} · ${p.year} · ${p.status}${p.featured ? ' · ★ Featured' : ''}`
          )
        );
        info.appendChild(el('p', 'admin-row-desc', p.summary));
        row.appendChild(info);

        const actions = el('div', 'admin-row-actions');
        const editBtn = el('button', 'btn btn-secondary btn-sm', 'Edit');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => populateProjectForm(p));

        const delBtn = el('button', 'btn btn-danger btn-sm', 'Delete');
        delBtn.type = 'button';
        delBtn.addEventListener('click', async () => {
          if (!window.confirm(`Delete project "${p.title}"?`)) return;
          try {
            await apiRequest(`/api/projects/${p.id}`, { method: 'DELETE' });
            showToast('Project deleted.');
            loadProjects();
          } catch (err) {
            showToast(err.message, true);
          }
        });

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        row.appendChild(actions);
        list.appendChild(row);
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // -------------------------------------------------------------------------
  // Skills CRUD
  // -------------------------------------------------------------------------
  function resetSkillForm() {
    document.getElementById('skill-form').reset();
    document.getElementById('skill-id').value = '';
    document.getElementById('skill-level').value = '85';
    document.getElementById('skill-order').value = '0';
    document.getElementById('skill-form-title').textContent = 'Add New Skill';
    document.getElementById('skill-cancel-btn').classList.add('hidden');
  }

  function populateSkillForm(s) {
    document.getElementById('skill-id').value = s.id;
    document.getElementById('skill-name').value = s.name;
    document.getElementById('skill-category').value = s.category;
    document.getElementById('skill-level').value = s.level;
    document.getElementById('skill-order').value = s.sort_order || 0;
    document.getElementById('skill-form-title').textContent = `Edit: ${s.name}`;
    document.getElementById('skill-cancel-btn').classList.remove('hidden');
  }

  async function loadSkills() {
    const list = document.getElementById('admin-skills-list');
    try {
      const data = await apiRequest('/api/skills');
      list.textContent = '';
      if (!data.skills.length) {
        list.appendChild(el('p', 'admin-row-desc', 'No skills yet.'));
        return;
      }

      data.skills.forEach((s) => {
        const row = el('div', 'admin-row');
        const info = el('div');
        info.appendChild(el('div', 'admin-row-title', s.name));
        info.appendChild(el('div', 'admin-row-meta', `${s.category} · ${s.level}%`));
        row.appendChild(info);

        const actions = el('div', 'admin-row-actions');
        const editBtn = el('button', 'btn btn-secondary btn-sm', 'Edit');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => populateSkillForm(s));

        const delBtn = el('button', 'btn btn-danger btn-sm', 'Delete');
        delBtn.type = 'button';
        delBtn.addEventListener('click', async () => {
          if (!window.confirm(`Delete skill "${s.name}"?`)) return;
          try {
            await apiRequest(`/api/skills/${s.id}`, { method: 'DELETE' });
            showToast('Skill deleted.');
            loadSkills();
          } catch (err) {
            showToast(err.message, true);
          }
        });

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        row.appendChild(actions);
        list.appendChild(row);
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // -------------------------------------------------------------------------
  // Messages Inbox
  // -------------------------------------------------------------------------
  async function loadMessages() {
    const list = document.getElementById('admin-messages-list');
    const badge = document.getElementById('unread-badge');
    try {
      const data = await apiRequest('/api/messages');
      if (badge) {
        badge.textContent = data.unreadCount > 0 ? `(${data.unreadCount})` : '';
      }
      list.textContent = '';
      if (!data.messages.length) {
        list.appendChild(el('p', 'admin-row-desc', 'No contact messages yet.'));
        return;
      }

      data.messages.forEach((m) => {
        const row = el('div', `admin-row${m.is_read ? '' : ' unread'}`);
        const info = el('div');
        info.appendChild(el('div', 'admin-row-title', `${m.is_read ? '' : '● '}${m.subject}`));
        info.appendChild(
          el(
            'div',
            'admin-row-meta',
            `${m.name} <${m.email}> · ${formatDate(m.created_at)}`
          )
        );
        info.appendChild(el('p', 'admin-row-desc', m.body));
        row.appendChild(info);

        const actions = el('div', 'admin-row-actions');
        const toggleBtn = el('button', 'btn btn-secondary btn-sm', m.is_read ? 'Mark Unread' : 'Mark Read');
        toggleBtn.type = 'button';
        toggleBtn.addEventListener('click', async () => {
          try {
            await apiRequest(`/api/messages/${m.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ is_read: !m.is_read })
            });
            loadMessages();
          } catch (err) {
            showToast(err.message, true);
          }
        });

        const delBtn = el('button', 'btn btn-danger btn-sm', 'Delete');
        delBtn.type = 'button';
        delBtn.addEventListener('click', async () => {
          if (!window.confirm('Delete this message?')) return;
          try {
            await apiRequest(`/api/messages/${m.id}`, { method: 'DELETE' });
            showToast('Message deleted.');
            loadMessages();
          } catch (err) {
            showToast(err.message, true);
          }
        });

        actions.appendChild(toggleBtn);
        actions.appendChild(delBtn);
        row.appendChild(actions);
        list.appendChild(row);
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function refreshAll() {
    loadProjects();
    loadSkills();
    loadMessages();
  }

  // -------------------------------------------------------------------------
  // Event Wiring
  // -------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    setupTabs();

    document.getElementById('logout-btn').addEventListener('click', signOut);

    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('admin-token-input').value.trim();
      if (val) verifyAndEnter(val);
    });

    document.getElementById('project-cancel-btn').addEventListener('click', resetProjectForm);
    document.getElementById('skill-cancel-btn').addEventListener('click', resetSkillForm);

    document.getElementById('project-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('project-id').value;
      const payload = {
        title: document.getElementById('proj-title').value.trim(),
        category: document.getElementById('proj-category').value,
        status: document.getElementById('proj-status').value,
        year: document.getElementById('proj-year').value.trim(),
        sort_order: Number(document.getElementById('proj-order').value || 0),
        summary: document.getElementById('proj-summary').value.trim(),
        description: document.getElementById('proj-description').value.trim(),
        tech_stack: document.getElementById('proj-tech').value,
        highlights: document.getElementById('proj-highlights').value,
        image_url: document.getElementById('proj-image').value.trim(),
        live_url: document.getElementById('proj-live').value.trim(),
        repo_url: document.getElementById('proj-repo').value.trim(),
        featured: document.getElementById('proj-featured').checked
      };

      try {
        if (id) {
          await apiRequest(`/api/projects/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
          });
          showToast('Project updated.');
        } else {
          await apiRequest('/api/projects', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
          showToast('Project created.');
        }
        resetProjectForm();
        loadProjects();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById('skill-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('skill-id').value;
      const payload = {
        name: document.getElementById('skill-name').value.trim(),
        category: document.getElementById('skill-category').value.trim(),
        level: Number(document.getElementById('skill-level').value || 80),
        sort_order: Number(document.getElementById('skill-order').value || 0)
      };

      try {
        if (id) {
          await apiRequest(`/api/skills/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
          });
          showToast('Skill updated.');
        } else {
          await apiRequest('/api/skills', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
          showToast('Skill added.');
        }
        resetSkillForm();
        loadSkills();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    if (token) {
      verifyAndEnter(token);
    } else {
      showLogin('');
    }
  });
})();
