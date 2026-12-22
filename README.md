# Mathu Metha S — Personal Portfolio Website (Full-Stack)

A modern, responsive full-stack personal portfolio for **Mathu Metha S** (B.Tech CSE, VIT University · Full-Stack Web Development Intern at Thiranex). Built with **HTML5, CSS3, and Vanilla JavaScript**, powered by a **Node.js / Express** REST API, **PostgreSQL** storage (with an automatic local **SQLite** fallback via `sql.js`), and configured for **Vercel** deployment.

- **GitHub:** https://github.com/smathumetha2006mia-tech
- **LinkedIn:** https://www.linkedin.com/in/mathu-metha-s-788553331
- **Live Demo:** *(Add your Vercel URL here after deploying)*

---

## Features

- **Frontend (`public/`)**
  - Clean editorial dark/light theme toggle (persisted in `localStorage`).
  - Dynamic **Hero**, **Projects**, **Skills**, **About / Experience**, and **Contact** sections.
  - Project category filter pills (`All`, `Full-Stack`, `Frontend`, `Backend`, `Data / AI`) + live debounced search.
  - Accessible project detail modal with highlights, tech stack badges, and live/repo links.
  - Custom `MM` monogram favicon and 4 project preview SVGs inside `public/assets/`.
  - Strict CSP compliance (zero inline scripts or inline style attributes) and XSS-safe DOM rendering.
- **Built-in Admin Panel (`/admin`)**
  - Token-protected dashboard to **Create, Edit, and Delete** projects and skills.
  - Contact inbox to view, mark read/unread, and delete submitted messages.
- **Backend (`server/` + `api/index.js`)**
  - Express 4 REST API with `helmet`, `cors`, `express-rate-limit`, parameterized SQL queries, and input validation.
  - Dual database driver (`server/db.js`):
    - **PostgreSQL (`pg`)** automatically when `DATABASE_URL` or `POSTGRES_URL` is set (works with local PostgreSQL, Supabase, Neon, or Vercel Postgres).
    - **SQLite (`sql.js`)** automatic local fallback persisted to `data/portfolio.sqlite` when no `DATABASE_URL` is configured (zero native C++ build tools needed).
- **Deployment**
  - Preconfigured `vercel.json` + serverless handler `api/index.js`.

---

## Project Structure

```text
personal-portfolio/
├── api/
│   └── index.js             # Vercel serverless entry point
├── db/
│   ├── schema.postgres.sql  # Standalone PostgreSQL schema
│   └── seed.postgres.sql    # Standalone PostgreSQL sample data
├── public/
│   ├── assets/
│   │   ├── favicon.svg
│   │   └── projects/*.svg   # Custom SVG project previews
│   ├── css/styles.css       # Dark/light editorial design system
│   ├── js/
│   │   ├── theme.js         # Theme toggle & mobile menu
│   │   ├── app.js           # Public portfolio client
│   │   └── admin.js         # Admin CRUD dashboard client
│   ├── index.html           # Main portfolio page
│   └── admin.html           # Admin dashboard page
├── server/
│   ├── app.js               # Express app, middleware & REST routes
│   ├── db.js                # PostgreSQL + SQLite/sql.js adapter
│   ├── index.js             # Local dev HTTP server
│   ├── profile.js           # ← Edit this file to personalize your profile!
│   ├── seed.js              # CLI seed runner (`npm run db:seed`)
│   ├── seedData.js          # Default projects & skills
│   └── validators.js        # Input validation & URL sanitization
├── .env.example
├── .gitignore
├── package.json
└── vercel.json
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 18+** (includes `npm`)
- **Optional:** PostgreSQL (local or hosted on Supabase / Neon). If omitted, the app automatically uses the built-in SQLite file at `data/portfolio.sqlite`.

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
copy .env.example .env   # Windows
# or: cp .env.example .env
```

Edit `.env`:
- Leave `DATABASE_URL=` blank for instant local SQLite mode, **or** paste your PostgreSQL connection string (`postgresql://user:pass@host:5432/dbname`).
- Set `ADMIN_TOKEN=` to a strong secret password (in local dev, omitting it defaults to `admin123`).

### 3. Run the Server
```bash
npm start
# or with live reload:
npm run dev
```

Visit:
- Portfolio: `http://localhost:3000`
- Admin Dashboard: `http://localhost:3000/admin`
- API Health Check: `http://localhost:3000/api/health`

To re-insert sample projects/skills anytime:
```bash
npm run db:seed
```

---

## Personalizing Your Content

1. **Profile, Bio, Socials & Experience** — Edit [`server/profile.js`](server/profile.js). Everything on the Hero, About, Experience, Contact info, and Footer updates automatically from this single file.
2. **Projects & Skills** — Either sign in at `/admin` to manage them live in the database, or edit [`server/seedData.js`](server/seedData.js) (and `db/seed.postgres.sql` if running SQL manually).
3. **Project Images** — Drop images into `public/assets/projects/` and reference them as `/assets/projects/your-image.png`, or paste any `https://` image URL in `/admin`.

---

## Connecting PostgreSQL (Supabase / Neon / Local)

1. Create a PostgreSQL database on [Supabase](https://supabase.com), [Neon](https://neon.tech), Vercel Postgres, or locally.
2. Copy the connection URI (`DATABASE_URL`).
3. Put it in `.env` locally (and in Vercel Project Settings → Environment Variables for production).
4. Tables (`projects`, `skills`, `messages`) and initial seed rows are created **automatically** on first startup. You can also run `db/schema.postgres.sql` and `db/seed.postgres.sql` manually in your SQL editor if you prefer.

---

## Deploying to Vercel

1. Push this folder to a **GitHub** repository.
2. Go to [Vercel](https://vercel.com) → **Add New Project** → import your repository.
3. Under **Environment Variables**, add:
   - `DATABASE_URL` — your PostgreSQL connection string (Supabase / Neon / Vercel Postgres)
   - `ADMIN_TOKEN` — a strong secret token for `/admin`
   - `NODE_ENV` — `production`
4. Click **Deploy**.
   - Static frontend files in `public/` are served from Vercel's CDN.
   - `/api/*` requests route to the Express serverless function in `api/index.js`.
   - `/admin` serves `public/admin.html`.

> **Important:** In serverless production environments (like Vercel), always set `DATABASE_URL` to a hosted PostgreSQL database so new projects, skills, and contact messages persist permanently across deployments and cold starts.

---

## REST API Overview

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & active DB status |
| `GET` | `/api/profile` | Public | Profile config & experience |
| `GET` | `/api/projects` | Public | List/filter projects (`?category=&search=&featured=true`) |
| `GET` | `/api/projects/:idOrSlug` | Public | Get single project |
| `POST` | `/api/projects` | Admin | Create project |
| `PUT` | `/api/projects/:id` | Admin | Update project |
| `DELETE` | `/api/projects/:id` | Admin | Delete project |
| `GET` | `/api/skills` | Public | List & group skills |
| `POST` | `/api/skills` | Admin | Create skill |
| `PUT` | `/api/skills/:id` | Admin | Update skill |
| `DELETE` | `/api/skills/:id` | Admin | Delete skill |
| `POST` | `/api/messages` | Public (rate-limited) | Submit contact message |
| `GET` | `/api/messages` | Admin | List contact inbox |
| `PATCH` | `/api/messages/:id` | Admin | Toggle read status |
| `DELETE` | `/api/messages/:id` | Admin | Delete message |
| `POST` | `/api/admin/verify` | Public (rate-limited) | Verify admin token |
