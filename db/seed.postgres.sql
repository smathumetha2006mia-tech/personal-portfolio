-- Sample seed data for PostgreSQL (Mathu Metha S)
-- Run after schema.postgres.sql (safe to re-run with ON CONFLICT DO NOTHING).

INSERT INTO projects (
  slug, title, category, summary, description, tech_stack, highlights,
  image_url, live_url, repo_url, year, status, featured, sort_order
) VALUES
(
  'personal-portfolio-fullstack',
  'Personal Portfolio Website',
  'Full-Stack',
  'Full-stack personal portfolio with dynamic project filtering, skills showcase, contact form persistence, and a token-protected admin panel.',
  'Built as a Thiranex Full-Stack Web Development internship project using semantic HTML5, modern CSS3, and vanilla JavaScript on the frontend with a Node.js/Express REST API backend. Supports PostgreSQL in production (with an automatic local SQLite fallback via sql.js) so projects, skills, and contact messages persist reliably.',
  '["HTML5","CSS3","JavaScript","Node.js","Express","PostgreSQL","Vercel"]',
  '["RESTful CRUD API for projects, skills, and contact messages using parameterized SQL queries","Dark/light theme toggle, category filter pills, live search, and accessible project modal","Token-protected /admin dashboard for managing content without editing code"]',
  '/assets/projects/portfolio.svg',
  '',
  'https://github.com/smathumetha2006mia-tech',
  '2026',
  'Live',
  TRUE,
  1
),
(
  'student-task-planner',
  'Student Task & Study Planner',
  'Full-Stack',
  'Academic planner concept for organizing coursework deadlines, lab submissions, and exam preparation schedules by priority.',
  'Designed for B.Tech students to track assignments, group projects, and revision milestones in one focused workspace. Features status filtering, priority tagging, and a clean relational schema planned for Node.js, Express, and PostgreSQL.',
  '["HTML5","CSS3","JavaScript","Node.js","Express","SQL"]',
  '["Subject-wise task categorization with due-date prioritization","Clean responsive layout optimized for laptop and mobile study sessions","Structured REST endpoint design ready for persistent PostgreSQL storage"]',
  '/assets/projects/studyplanner.svg',
  '',
  'https://github.com/smathumetha2006mia-tech',
  '2026',
  'In Progress',
  TRUE,
  2
),
(
  'python-expense-tracker',
  'Expense & Budget Tracker',
  'Backend',
  'Python-based expense tracker for logging daily spending, grouping entries by category, and generating monthly budget summaries.',
  'A practical Python project focused on clean modular code, input validation, and structured data handling. Supports adding and filtering expenses, calculating category totals, and exporting clean reports for personal budgeting.',
  '["Python","SQL","CSV","CLI","OOP"]',
  '["Modular Python functions with validation for dates, amounts, and categories","Monthly spending breakdown and remaining budget calculation","Easy extension path to a REST API or PostgreSQL backend"]',
  '/assets/projects/pyexpense.svg',
  '',
  'https://github.com/smathumetha2006mia-tech',
  '2025',
  'Case Study',
  TRUE,
  3
),
(
  'dsa-cpp-java-practice',
  'DSA Problem Solving Lab',
  'Algorithms',
  'Structured collection of data structures and algorithms implementations in C++ and Java with complexity notes.',
  'Ongoing computer science practice repository built alongside B.Tech CSE coursework at VIT University. Covers arrays, linked lists, stacks, queues, trees, graphs, sorting, searching, and dynamic programming patterns in both C++ and Java.',
  '["C++","Java","Python","Data Structures","Algorithms"]',
  '["Clean implementations comparing iterative and recursive approaches","Time and space complexity annotations for quick exam and interview revision","Covers core coding patterns across arrays, strings, trees, and graphs"]',
  '/assets/projects/dsa-lab.svg',
  '',
  'https://github.com/smathumetha2006mia-tech',
  '2025',
  'Open Source',
  FALSE,
  4
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO skills (name, category, level, sort_order) VALUES
  ('Python', 'Programming Languages', 90, 1),
  ('C++', 'Programming Languages', 86, 2),
  ('Java', 'Programming Languages', 84, 3),
  ('HTML5 & Semantic Markup', 'Frontend Development', 88, 1),
  ('CSS3 / Grid / Flexbox', 'Frontend Development', 85, 2),
  ('JavaScript (ES6+)', 'Frontend Development', 82, 3),
  ('Node.js & Express.js', 'Backend & Database', 80, 1),
  ('REST API Design', 'Backend & Database', 78, 2),
  ('PostgreSQL & SQL', 'Backend & Database', 80, 3),
  ('SQLite', 'Backend & Database', 78, 4),
  ('Git & GitHub', 'Tools & Deployment', 82, 1),
  ('Vercel Deployment', 'Tools & Deployment', 78, 2),
  ('VS Code', 'Tools & Deployment', 90, 3)
ON CONFLICT (name, category) DO NOTHING;
