require('dotenv').config();
const { initDatabase, seedIfEmpty, getDbStatus, closeDatabase } = require('./db');

async function main() {
  await initDatabase();
  await seedIfEmpty({ force: true });
  const status = getDbStatus();
  console.log(`[seed] Completed successfully using ${status.engine}.`);
  await closeDatabase();
}

main().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
