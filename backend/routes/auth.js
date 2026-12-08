const bcrypt = require('bcryptjs');
const { ObjectId, getDb } = require('../config/database');
const { collection: users } = require('../models/User');
const { authenticate, createSession, destroySession, getSession, getToken, setSessionCookie, clearSessionCookie } = require('../middleware/auth');
const { sendJson, readJson } = require('../lib/http');

const usernamePattern = /^[a-zA-Z0-9_-]{3,24}$/;

async function handleAuth(req, res, pathname) {
  const userCollection = users(getDb());
  if (req.method === 'POST' && pathname === '/api/auth/login') {
    const body = await readJson(req);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username || !password) return sendJson(res, 400, { error: 'Enter your username and password.' });
    if (password.length > 128) return sendJson(res, 400, { error: 'Password must be 128 characters or fewer.' });

    const user = await userCollection.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return sendJson(res, 401, { error: 'The username or password is incorrect.' });
    }

    const token = createSession(user._id);
    setSessionCookie(res, token);
    return sendJson(res, 200, { user: { username: user.username } });
  }

  if (req.method === 'POST' && pathname === '/api/auth/logout') {
    destroySession(getToken(req));
    clearSessionCookie(res);
    return sendJson(res, 200, { message: 'Signed out successfully.' });
  }

  if (pathname === '/api/auth/status' && req.method === 'GET') {
    const session = getSession(req);
    if (!session) return sendJson(res, 200, { authenticated: false });
    const user = await userCollection.findOne(
      { _id: new ObjectId(session.userId) },
      { projection: { username: 1 } }
    );
    if (!user) {
      destroySession(session.token);
      clearSessionCookie(res);
      return sendJson(res, 200, { authenticated: false });
    }
    return sendJson(res, 200, { authenticated: true, username: user.username });
  }

  if (pathname === '/api/auth/profile' && req.method === 'GET') {
    const session = authenticate(req, res);
    if (!session) return;
    const user = await userCollection.findOne(
      { _id: new ObjectId(session.userId) },
      { projection: { username: 1, createdAt: 1 } }
    );
    if (!user) return sendJson(res, 401, { error: 'Account no longer exists.' });
    return sendJson(res, 200, { username: user.username, createdAt: user.createdAt });
  }

  if (pathname === '/api/auth/profile' && req.method === 'PUT') {
    const session = authenticate(req, res);
    if (!session) return;
    const body = await readJson(req);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    if (!usernamePattern.test(username)) {
      return sendJson(res, 400, { error: 'Username must be 3-24 letters, numbers, underscores, or hyphens.' });
    }
    if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) {
      return sendJson(res, 400, { error: 'New password must contain 8-128 characters.' });
    }
    if (currentPassword.length > 128) return sendJson(res, 400, { error: 'Current password must be 128 characters or fewer.' });
    const user = await userCollection.findOne({ _id: new ObjectId(session.userId) });
    if (!user) return sendJson(res, 401, { error: 'Account no longer exists.' });
    if (!currentPassword || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return sendJson(res, 400, { error: 'Enter your current password to save account changes.' });
    }
    const duplicate = await userCollection.findOne({ username, _id: { $ne: user._id } });
    if (duplicate) return sendJson(res, 409, { error: 'That username is already in use.' });

    const updates = { username };
    if (newPassword) updates.passwordHash = await bcrypt.hash(newPassword, 12);
    try {
      await userCollection.updateOne({ _id: user._id }, { $set: updates });
    } catch (error) {
      if (error.code === 11000) return sendJson(res, 409, { error: 'That username is already in use.' });
      throw error;
    }
    return sendJson(res, 200, { username, message: 'Account settings saved.' });
  }

  if (pathname === '/api/auth/login' || pathname === '/api/auth/logout') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (pathname === '/api/auth/status') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (pathname === '/api/auth/profile') {
    res.setHeader('Allow', 'GET, PUT');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  return false;
}

module.exports = { handleAuth };
