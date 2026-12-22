(function () {
  const state = {
    allProjects: [],
    activeCategory: 'All',
    searchQuery: '',
    lastFocusedElement: null
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function safeUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    const trimmed = value.trim();
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch {
      return '';
    }
    return '';
  }

  function showNotice(message) {
    const banner = document.getElementById('api-notice');
    if (!banner) return;
    banner.textContent = message;
    banner.classList.remove('hidden');
  }

  async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return res.json();
  }

  // -------------------------------------------------------------------------
  // Profile & Health
  // -------------------------------------------------------------------------
  function renderProfile(profile) {
    if (!profile) return;

    document.title = `${profile.name} — ${profile.role}`;
    document.getElementById('brand-mark').textContent = profile.monogram || 'MM';
    document.getElementById('brand-name').textContent = profile.name || 'Mathu Metha S';
    document.getElementById('availability-text').textContent = profile.availability || 'Available';
    document.getElementById('panel-role').textContent = profile.role || 'Full-Stack Developer';
    document.getElementById('panel-location').textContent = profile.location || '';
    document.getElementById('contact-email').textContent = profile.email || '';
    document.getElementById('contact-location').textContent = profile.location || '';
    document.getElementById('hero-subheadline').textContent = profile.subheadline || '';

    const yearEl = document.getElementById('panel-year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    const footerCopy = document.getElementById('footer-copy');
    if (footerCopy) {
      footerCopy.textContent = `© ${new Date().getFullYear()} ${profile.name}. Built with HTML, CSS, JS, Express & PostgreSQL.`;
    }

    // Highlight last 3 words of headline cleanly without innerHTML
    const headlineEl = document.getElementById('hero-headline');
    if (headlineEl && profile.headline) {
      headlineEl.textContent = '';
      const words = profile.headline.trim().split(/\s+/);
      if (words.length > 3) {
        const leading = words.slice(0, -3).join(' ') + ' ';
        const trailing = words.slice(-3).join(' ');
        headlineEl.appendChild(document.createTextNode(leading));
        headlineEl.appendChild(el('span', 'hero-accent', trailing));
      } else {
        headlineEl.textContent = profile.headline;
      }
    }

    // Resume link
    const resumeLink = document.getElementById('resume-link');
    const safeResume = safeUrl(profile.resumeUrl);
    if (resumeLink && safeResume) {
      resumeLink.href = safeResume;
      resumeLink.classList.remove('hidden');
    }

    // Social links
    const socialsContainer = document.getElementById('social-links');
    if (socialsContainer && profile.socials) {
      socialsContainer.textContent = '';
      const labels = [
        ['github', 'GitHub'],
        ['linkedin', 'LinkedIn'],
        ['x', 'X / Twitter'],
        ['website', 'Website']
      ];
      labels.forEach(([key, label]) => {
        const url = safeUrl(profile.socials[key]);
        if (!url) return;
        const a = el('a', '', `${label} ↗`);
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        socialsContainer.appendChild(a);
      });
    }

    // Stats
    const statsContainer = document.getElementById('hero-stats');
    if (statsContainer && Array.isArray(profile.stats)) {
      statsContainer.textContent = '';
      profile.stats.forEach((stat) => {
        const item = el('div', 'stat-item');
        item.appendChild(el('span', 'stat-label', stat.label));
        item.appendChild(el('span', 'stat-value', stat.value));
        statsContainer.appendChild(item);
      });
    }

    // About paragraphs
    const aboutContainer = document.getElementById('about-copy');
    if (aboutContainer && Array.isArray(profile.about)) {
      aboutContainer.textContent = '';
      profile.about.forEach((paragraph) => {
        aboutContainer.appendChild(el('p', '', paragraph));
      });
    }

    // Experience timeline
    const timeline = document.getElementById('experience-timeline');
    if (timeline && Array.isArray(profile.experience)) {
      timeline.textContent = '';
      profile.experience.forEach((entry) => {
        const card = el('article', 'timeline-item');
        card.appendChild(el('div', 'timeline-period', entry.period));
        card.appendChild(el('h3', 'timeline-role', entry.role));
        card.appendChild(el('div', 'timeline-company', entry.company));
        card.appendChild(el('p', 'timeline-summary', entry.summary));
        timeline.appendChild(card);
      });
    }
  }

  async function loadHealth() {
    const label = document.getElementById('db-status-label');
    if (!label) return;
    try {
      const data = await fetchJson('/api/health');
      const engine = data.database && data.database.engine ? data.database.engine : 'connected';
      label.textContent = engine === 'postgresql' ? 'PostgreSQL Live' : 'SQLite Fallback';
    } catch {
      label.textContent = 'Offline';
    }
  }

  // -------------------------------------------------------------------------
  // Projects
  // -------------------------------------------------------------------------
  function renderCategoryFilters(projects) {
    const container = document.getElementById('category-filters');
    if (!container) return;

    const categories = ['All', ...new Set(projects.map((p) => p.category).filter(Boolean))];
    container.textContent = '';

    categories.forEach((category) => {
      const btn = el('button', `pill${state.activeCategory === category ? ' active' : ''}`, category);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(state.activeCategory === category));
      btn.addEventListener('click', () => {
        state.activeCategory = category;
        renderCategoryFilters(state.allProjects);
        loadFilteredProjects();
      });
      container.appendChild(btn);
    });
  }

  function buildProjectCard(project) {
    const card = el('article', 'project-card');

    const media = el('div', 'project-media');
    const img = document.createElement('img');
    img.src = safeUrl(project.image_url) || '/assets/projects/portfolio.svg';
    img.alt = `${project.title} preview`;
    img.loading = 'lazy';
    media.appendChild(img);

    if (project.featured) {
      media.appendChild(el('span', 'project-featured', 'Featured'));
    }
    media.appendChild(el('span', 'project-status', project.status || 'Live'));
    card.appendChild(media);

    const body = el('div', 'project-body');
    const meta = el('div', 'project-meta-row');
    meta.appendChild(el('span', '', project.category));
    meta.appendChild(el('span', '', project.year || ''));
    body.appendChild(meta);

    body.appendChild(el('h3', 'project-title', project.title));
    body.appendChild(el('p', 'project-summary', project.summary));

    const tags = el('div', 'tag-list');
    (project.tech_stack || []).slice(0, 5).forEach((tech) => {
      tags.appendChild(el('span', 'tag', tech));
    });
    body.appendChild(tags);

    const footer = el('div', 'project-footer');
    const links = el('div', 'project-links');
    const live = safeUrl(project.live_url);
    const repo = safeUrl(project.repo_url);
    if (live) {
      const a = el('a', '', 'Live ↗');
      a.href = live;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      links.appendChild(a);
    }
    if (repo) {
      const a = el('a', '', 'Code ↗');
      a.href = repo;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      links.appendChild(a);
    }
    footer.appendChild(links);

    const detailsBtn = el('button', 'btn btn-secondary btn-sm', 'Details');
    detailsBtn.type = 'button';
    detailsBtn.addEventListener('click', () => openProjectModal(project, detailsBtn));
    footer.appendChild(detailsBtn);

    body.appendChild(footer);
    card.appendChild(body);
    return card;
  }

  function renderProjects(projects) {
    const grid = document.getElementById('projects-grid');
    if (!grid) return;
    grid.textContent = '';

    if (!projects.length) {
      const empty = el('div', 'empty-state');
      empty.appendChild(el('p', '', 'No projects matched your current filter or search.'));
      const reset = el('button', 'btn btn-secondary btn-sm', 'Reset filters');
      reset.type = 'button';
      reset.addEventListener('click', () => {
        state.activeCategory = 'All';
        state.searchQuery = '';
        const input = document.getElementById('project-search');
        if (input) input.value = '';
        renderCategoryFilters(state.allProjects);
        renderProjects(state.allProjects);
      });
      empty.appendChild(reset);
      grid.appendChild(empty);
      return;
    }

    projects.forEach((project) => {
      grid.appendChild(buildProjectCard(project));
    });
  }

  async function loadFilteredProjects() {
    const params = new URLSearchParams();
    if (state.activeCategory && state.activeCategory !== 'All') {
      params.set('category', state.activeCategory);
    }
    if (state.searchQuery.trim()) {
      params.set('search', state.searchQuery.trim());
    }
    const qs = params.toString();
    try {
      const data = await fetchJson(`/api/projects${qs ? `?${qs}` : ''}`);
      renderProjects(data.projects || []);
    } catch {
      showNotice('Could not reach the backend API. Make sure the Express server is running (npm start).');
    }
  }

  async function loadInitialProjects() {
    try {
      const data = await fetchJson('/api/projects');
      state.allProjects = data.projects || [];
      renderCategoryFilters(state.allProjects);
      renderProjects(state.allProjects);
    } catch {
      showNotice('Unable to load projects from /api/projects. Start the server with "npm start" to enable database features.');
      renderProjects([]);
    }
  }

  // -------------------------------------------------------------------------
  // Modal
  // -------------------------------------------------------------------------
  function openProjectModal(project, triggerEl) {
    state.lastFocusedElement = triggerEl || document.activeElement;
    const modal = document.getElementById('project-modal');
    if (!modal) return;

    document.getElementById('modal-image').src =
      safeUrl(project.image_url) || '/assets/projects/portfolio.svg';
    document.getElementById('modal-image').alt = `${project.title} preview`;
    document.getElementById('modal-category').textContent = project.category;
    document.getElementById('modal-meta-right').textContent = `${project.year || ''} · ${project.status || 'Live'}`;
    document.getElementById('modal-title').textContent = project.title;
    document.getElementById('modal-description').textContent = project.description || project.summary;

    const tags = document.getElementById('modal-tags');
    tags.textContent = '';
    (project.tech_stack || []).forEach((tech) => tags.appendChild(el('span', 'tag', tech)));

    const highlights = document.getElementById('modal-highlights');
    highlights.textContent = '';
    (project.highlights || []).forEach((item) => highlights.appendChild(el('li', '', item)));

    const actions = document.getElementById('modal-actions');
    actions.textContent = '';
    const live = safeUrl(project.live_url);
    const repo = safeUrl(project.repo_url);
    if (live) {
      const a = el('a', 'btn btn-primary', 'Open Live Demo ↗');
      a.href = live;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      actions.appendChild(a);
    }
    if (repo) {
      const a = el('a', 'btn btn-secondary', 'View Source Code ↗');
      a.href = repo;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      actions.appendChild(a);
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    document.getElementById('modal-close').focus();
  }

  function closeProjectModal() {
    const modal = document.getElementById('project-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    document.body.style.overflow = '';
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
      state.lastFocusedElement.focus();
    }
  }

  // -------------------------------------------------------------------------
  // Skills
  // -------------------------------------------------------------------------
  async function loadSkills() {
    const grid = document.getElementById('skills-grid');
    if (!grid) return;

    try {
      const data = await fetchJson('/api/skills');
      const grouped = data.grouped || {};
      const categories = Object.keys(grouped);
      grid.textContent = '';

      if (!categories.length) {
        grid.appendChild(el('p', 'empty-state', 'No skills added yet. Add them from the Admin panel.'));
        return;
      }

      categories.forEach((category) => {
        const card = el('article', 'skill-group');
        const heading = el('h3', 'skill-group-title');
        heading.appendChild(document.createTextNode(category));
        heading.appendChild(el('span', 'skill-level', `${grouped[category].length}`));
        card.appendChild(heading);

        const list = el('div', 'skill-list');
        grouped[category].forEach((skill) => {
          const item = el('div');
          const row = el('div', 'skill-row-head');
          row.appendChild(el('span', '', skill.name));
          row.appendChild(el('span', 'skill-level', `${skill.level}%`));
          item.appendChild(row);

          const track = el('div', 'progress-track');
          const fill = el('div', 'progress-fill');
          const clamped = Math.max(0, Math.min(100, Number(skill.level) || 0));
          // Assign width via CSSOM (CSP-safe)
          requestAnimationFrame(() => {
            fill.style.width = `${clamped}%`;
          });
          track.appendChild(fill);
          item.appendChild(track);
          list.appendChild(item);
        });

        card.appendChild(list);
        grid.appendChild(card);
      });
    } catch {
      grid.textContent = '';
      grid.appendChild(el('p', 'empty-state', 'Skills will appear once the API server is running.'));
    }
  }

  // -------------------------------------------------------------------------
  // Contact Form
  // -------------------------------------------------------------------------
  function setupContactForm() {
    const form = document.getElementById('contact-form');
    const feedback = document.getElementById('contact-feedback');
    const submitBtn = document.getElementById('contact-submit');
    if (!form || !feedback || !submitBtn) return;

    function showFeedback(type, message) {
      feedback.className = `form-feedback ${type}`;
      feedback.textContent = message;
      feedback.classList.remove('hidden');
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      feedback.classList.add('hidden');

      const payload = {
        name: document.getElementById('contact-name').value.trim(),
        email: document.getElementById('contact-sender-email').value.trim(),
        subject: document.getElementById('contact-subject').value.trim(),
        body: document.getElementById('contact-body').value.trim()
      };

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending…';

      try {
        const res = await fetch('/api/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
          showFeedback('error', data.error || 'Could not send your message. Please check your entries.');
          return;
        }
        form.reset();
        showFeedback('success', data.message || 'Message received! Thank you for reaching out.');
      } catch {
        showFeedback('error', 'Network error while sending message. Ensure the server is running.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Message';
      }
    });
  }

  // -------------------------------------------------------------------------
  // Boot
  // -------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('project-search');
    let searchTimer = null;
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadFilteredProjects, 200);
      });
    }

    const modalClose = document.getElementById('modal-close');
    const modal = document.getElementById('project-modal');
    if (modalClose) modalClose.addEventListener('click', closeProjectModal);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeProjectModal();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeProjectModal();
    });

    setupContactForm();
    loadHealth();
    fetchJson('/api/profile').then(renderProfile).catch(() => {});
    loadInitialProjects();
    loadSkills();
  });
})();
