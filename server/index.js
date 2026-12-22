require('dotenv').config();
const { createApp } = require('./app');
const { initDatabase, getDbStatus } = require('./db');

const PORT = Number.parseInt(process.env.PORT || '3000', 10);

async function start() {
  await initDatabase();
  const status = getDbStatus();
  const app = createApp({ serveStatic: true });

  app.listen(PORT, () => {
    console.log('');
    console.log('  Personal Portfolio Server Ready');
    console.log(`  Local URL : http://localhost:${PORT}`);
    console.log(`  Admin URL : http://localhost:${PORT}/admin`);
    console.log(`  Database  : ${status.engine}${status.persisted ? '' : ' (in-memory)'}`);
    if (!process.env.ADMIN_TOKEN && process.env.NODE_ENV !== 'production') {
      console.log('  Dev Admin : token "admin123" (set ADMIN_TOKEN in .env for production)');
    }
    console.log('');
  });
}

start().catch((err) => {
  console.error('[server] Failed to start:', err);
  process.exit(1);
});
