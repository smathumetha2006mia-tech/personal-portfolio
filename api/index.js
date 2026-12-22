const { createApp } = require('../server/app');

// Vercel serverless entry point — static files in /public are served by Vercel's CDN.
const app = createApp({ serveStatic: false });

module.exports = app;
