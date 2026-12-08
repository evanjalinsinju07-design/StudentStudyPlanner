const { ObjectId, getDb } = require('../config/database');
const { collection: users } = require('../models/User');
const { collection: taskCollection } = require('../models/Task');
const { authenticate } = require('../middleware/auth');
const { sendJson } = require('../lib/http');

function localDayStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

async function handleDashboard(req, res, pathname) {
  if (pathname !== '/api/dashboard' && pathname !== '/api/progress') return false;
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  const session = authenticate(req, res);
  if (!session) return true;

  const database = getDb();
  const userId = new ObjectId(session.userId);
  const [user, tasks] = await Promise.all([
    users(database).findOne({ _id: userId }, { projection: { username: 1 } }),
    taskCollection(database).find({ userId }).sort({ dueDate: 1 }).toArray()
  ]);
  if (!user) return sendJson(res, 401, { error: 'Account no longer exists.' });

  const total = tasks.length;
  const completed = tasks.filter(task => task.status === 'completed').length;
  const today = localDayStart(new Date());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const pending = tasks.filter(task => task.status === 'pending');
  const todayTasks = tasks.filter(task => task.dueDate >= today && task.dueDate < tomorrow);
  const todayPending = todayTasks.filter(task => task.status === 'pending');
  const completedToday = tasks.filter(task =>
    task.status === 'completed' && task.updatedAt >= today && task.updatedAt < tomorrow
  ).length;
  const upcoming = pending.filter(task => task.dueDate >= today).slice(0, 5);
  const recent = [...tasks].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 5);
  const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(date.getDate() - 6 + index);
    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);
    const count = tasks.filter(task => task.updatedAt >= date && task.updatedAt < nextDate).length;
    return { date: dateKey(date), label: date.toLocaleDateString('en', { weekday: 'short' }), count };
  });
  const stats = {
    total,
    completed,
    pending: total - completed,
    progress: total ? Math.round(completed / total * 100) : 0,
    completedToday
  };

  if (pathname === '/api/dashboard') {
    return sendJson(res, 200, {
      username: user.username,
      stats: { ...stats, today: todayPending.length },
      todayTasks,
      upcoming,
      recent,
      weeklyActivity
    });
  }

  const subjectTotals = new Map();
  tasks.forEach(task => {
    const item = subjectTotals.get(task.subject) || { total: 0, completed: 0 };
    item.total += 1;
    if (task.status === 'completed') item.completed += 1;
    subjectTotals.set(task.subject, item);
  });
  const subjectProgress = [...subjectTotals.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([subject, item]) => ({
    subject,
    ...item,
    progress: Math.round(item.completed / item.total * 100)
  }));
  return sendJson(res, 200, { stats, subjectProgress, weeklyActivity });
}

module.exports = { handleDashboard };
