const crypto = require('node:crypto');

const sessions = new Map();
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const COOKIE_NAME = 'studymate_session';

function signSessionId(id) {
  return crypto.createHmac('sha256', process.env.SESSION_SECRET).update(id).digest('hex');
}

function cookieOptions(maxAgeSeconds) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}${secure}`;
}

function createSession(userId) {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(id);
  }
  const id = crypto.randomBytes(32).toString('hex');
  sessions.set(id, { userId: String(userId), expiresAt: now + SESSION_TTL_MS });
  return `${id}.${signSessionId(id)}`;
}

function getToken(req) {
  const cookieHeader = req.headers.cookie || '';
  const entry = cookieHeader.split(';').map(part => part.trim())
    .find(part => part.startsWith(`${COOKIE_NAME}=`));
  if (!entry) return null;
  const token = entry.slice(COOKIE_NAME.length + 1);
  const [id, signature] = token.split('.');
  if (!id || !signature) return null;
  const expected = signSessionId(id);
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(providedBuffer, expectedBuffer)) return null;
  return id;
}

function getSession(req) {
  const token = getToken(req);
  const session = token && sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (token) sessions.delete(token);
    return null;
  }
  return { userId: session.userId, token };
}

function authenticate(req, res) {
  const session = getSession(req);
  if (!session) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: 'Please sign in to continue.' }));
    return null;
  }
  return session;
}

function destroySession(token) {
  if (token) sessions.delete(token);
}

function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; ${cookieOptions(SESSION_TTL_MS / 1000)}`);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; ${cookieOptions(0)}`);
}

module.exports = { authenticate, createSession, destroySession, getSession, getToken, setSessionCookie, clearSessionCookie };
