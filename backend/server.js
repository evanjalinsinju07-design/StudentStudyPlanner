require('dotenv').config();
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { connectDatabase } = require('./config/database');
const { sendJson } = require('./lib/http');
const { handleAuth } = require('./routes/auth');
const { handleTasks } = require('./routes/tasks');
const { handleDashboard } = require('./routes/dashboard');
const { handleSubjects } = require('./routes/subjects');
const { getSession } = require('./middleware/auth');

const frontendRoot = path.resolve(__dirname, '..', 'frontend');
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function serveFrontend(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Method not allowed.' });
  let relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  try {
    relativePath = decodeURIComponent(relativePath);
  } catch {
    return sendJson(res, 400, { error: 'Invalid URL path.' });
  }
  const filePath = path.resolve(frontendRoot, relativePath);
  if (!filePath.startsWith(frontendRoot + path.sep) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return sendJson(res, 404, { error: 'Page not found.' });
  }
  const contentType = contentTypes[path.extname(filePath).toLowerCase()];
  if (!contentType) return sendJson(res, 404, { error: 'File type is not served.' });
  if (path.extname(filePath).toLowerCase() === '.html' && path.basename(filePath) !== 'index.html' && !getSession(req)) {
    res.writeHead(302, { Location: '/', 'Cache-Control': 'no-store' });
    return res.end();
  }
  res.writeHead(200, {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': path.extname(filePath) === '.html' ? 'no-store' : 'public, max-age=3600'
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}

async function handleRequest(req, res) {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const handled = await handleAuth(req, res, url.pathname);
    if (handled !== false) return;
    const tasksHandled = await handleTasks(req, res, url.pathname, url.searchParams);
    if (tasksHandled !== false) return;
    const subjectsHandled = await handleSubjects(req, res, url.pathname);
    if (subjectsHandled !== false) return;
    const dashboardHandled = await handleDashboard(req, res, url.pathname);
    if (dashboardHandled !== false) return;
    return sendJson(res, 404, { error: 'API route not found.' });
  }
  return serveFrontend(req, res, url.pathname);
}

async function start() {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error('SESSION_SECRET must be set to at least 32 characters in .env.');
  }
  await connectDatabase();
  const port = Number(process.env.PORT) || 3000;
  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch(error => {
      console.error(error);
      if (!res.headersSent) sendJson(res, error.statusCode || 500, {
        error: error.statusCode ? error.message : 'An unexpected server error occurred.'
      });
      else res.destroy(error);
    });
  });
  server.listen(port, () => console.log(`StudyMate is available at http://localhost:${port}`));
}

start().catch(error => {
  console.error(`StudyMate startup failed: ${error.message}`);
  process.exitCode = 1;
});
