/**
 * Seed projects & skills tailored for Mathu Metha S.
 * Used automatically when the database is empty, or via `npm run db:seed`.
 */

const seedProjects = [
  {
    slug: 'personal-portfolio-fullstack',
    title: 'Personal Portfolio Website',
    category: 'Full-Stack',
    summary:
      'Full-stack personal portfolio with dynamic project filtering, skills showcase, contact form persistence, and a token-protected admin panel.',
    description:
      'Built as a Thiranex Full-Stack Web Development internship project using semantic HTML5, modern CSS3, and vanilla JavaScript on the frontend with a Node.js/Express REST API backend. Supports PostgreSQL in production (with an automatic local SQLite fallback via sql.js) so projects, skills, and contact messages persist reliably.',
    tech_stack: ['HTML5', 'CSS3', 'JavaScript', 'Node.js', 'Express', 'PostgreSQL', 'Vercel'],
    highlights: [
      'RESTful CRUD API for projects, skills, and contact messages using parameterized SQL queries',
      'Dark/light theme toggle, category filter pills, live search, and accessible project modal',
      'Token-protected /admin dashboard for managing content without editing code'
    ],
    image_url: '/assets/projects/portfolio.svg',
    live_url: '',
    repo_url: 'https://github.com/smathumetha2006mia-tech',
    year: '2026',
    status: 'Live',
    featured: true,
    sort_order: 1
  },
  {
    slug: 'student-task-planner',
    title: 'Student Task & Study Planner',
    category: 'Full-Stack',
    summary:
      'Academic planner concept for organizing coursework deadlines, lab submissions, and exam preparation schedules by priority.',
    description:
      'Designed for B.Tech students to track assignments, group projects, and revision milestones in one focused workspace. Features status filtering, priority tagging, and a clean relational schema planned for Node.js, Express, and PostgreSQL.',
    tech_stack: ['HTML5', 'CSS3', 'JavaScript', 'Node.js', 'Express', 'SQL'],
    highlights: [
      'Subject-wise task categorization with due-date prioritization',
      'Clean responsive layout optimized for laptop and mobile study sessions',
      'Structured REST endpoint design ready for persistent PostgreSQL storage'
    ],
    image_url: '/assets/projects/studyplanner.svg',
    live_url: '',
    repo_url: 'https://github.com/smathumetha2006mia-tech',
    year: '2026',
    status: 'In Progress',
    featured: true,
    sort_order: 2
  },
  {
    slug: 'python-expense-tracker',
    title: 'Expense & Budget Tracker',
    category: 'Backend',
    summary:
      'Python-based expense tracker for logging daily spending, grouping entries by category, and generating monthly budget summaries.',
    description:
      'A practical Python project focused on clean modular code, input validation, and structured data handling. Supports adding and filtering expenses, calculating category totals, and exporting clean reports for personal budgeting.',
    tech_stack: ['Python', 'SQL', 'CSV', 'CLI', 'OOP'],
    highlights: [
      'Modular Python functions with validation for dates, amounts, and categories',
      'Monthly spending breakdown and remaining budget calculation',
      'Easy extension path to a REST API or PostgreSQL backend'
    ],
    image_url: '/assets/projects/pyexpense.svg',
    live_url: '',
    repo_url: 'https://github.com/smathumetha2006mia-tech',
    year: '2025',
    status: 'Case Study',
    featured: true,
    sort_order: 3
  },
  {
    slug: 'dsa-cpp-java-practice',
    title: 'DSA Problem Solving Lab',
    category: 'Algorithms',
    summary:
      'Structured collection of data structures and algorithms implementations in C++ and Java with complexity notes.',
    description:
      'Ongoing computer science practice repository built alongside B.Tech CSE coursework at VIT University. Covers arrays, linked lists, stacks, queues, trees, graphs, sorting, searching, and dynamic programming patterns in both C++ and Java.',
    tech_stack: ['C++', 'Java', 'Python', 'Data Structures', 'Algorithms'],
    highlights: [
      'Clean implementations comparing iterative and recursive approaches',
      'Time and space complexity annotations for quick exam and interview revision',
      'Covers core coding patterns across arrays, strings, trees, and graphs'
    ],
    image_url: '/assets/projects/dsa-lab.svg',
    live_url: '',
    repo_url: 'https://github.com/smathumetha2006mia-tech',
    year: '2025',
    status: 'Open Source',
    featured: false,
    sort_order: 4
  }
];

const seedSkills = [
  { name: 'Python', category: 'Programming Languages', level: 90, sort_order: 1 },
  { name: 'C++', category: 'Programming Languages', level: 86, sort_order: 2 },
  { name: 'Java', category: 'Programming Languages', level: 84, sort_order: 3 },
  { name: 'HTML5 & Semantic Markup', category: 'Frontend Development', level: 88, sort_order: 1 },
  { name: 'CSS3 / Grid / Flexbox', category: 'Frontend Development', level: 85, sort_order: 2 },
  { name: 'JavaScript (ES6+)', category: 'Frontend Development', level: 82, sort_order: 3 },
  { name: 'Node.js & Express.js', category: 'Backend & Database', level: 80, sort_order: 1 },
  { name: 'REST API Design', category: 'Backend & Database', level: 78, sort_order: 2 },
  { name: 'PostgreSQL & SQL', category: 'Backend & Database', level: 80, sort_order: 3 },
  { name: 'SQLite', category: 'Backend & Database', level: 78, sort_order: 4 },
  { name: 'Git & GitHub', category: 'Tools & Deployment', level: 82, sort_order: 1 },
  { name: 'Vercel Deployment', category: 'Tools & Deployment', level: 78, sort_order: 2 },
  { name: 'VS Code', category: 'Tools & Deployment', level: 90, sort_order: 3 }
];

module.exports = { seedProjects, seedSkills };
