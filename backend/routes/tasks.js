const { ObjectId, getDb } = require('../config/database');
const { collection: tasks } = require('../models/Task');
const { authenticate } = require('../middleware/auth');
const { sendJson, readJson } = require('../lib/http');

const priorities = new Set(['low', 'medium', 'high']);
const statuses = new Set(['pending', 'completed']);

function parseTask(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const dueDate = new Date(body.dueDate);
  if (!title || title.length > 120) return { error: 'Task title is required and must be 120 characters or fewer.' };
  if (!subject || subject.length > 60) return { error: 'Subject is required and must be 60 characters or fewer.' };
  if (description.length > 1000) return { error: 'Description must be 1000 characters or fewer.' };
  if (!Number.isFinite(dueDate.getTime())) return { error: 'Choose a valid due date and time.' };
  if (body.priority !== undefined && !priorities.has(body.priority)) return { error: 'Choose a valid priority.' };
  if (body.status !== undefined && !statuses.has(body.status)) return { error: 'Choose a valid task status.' };
  return {
    value: {
      title,
      subject,
      description,
      dueDate,
      priority: body.priority || 'medium',
      status: body.status || 'pending'
    }
  };
}

async function handleTasks(req, res, pathname, searchParams) {
  const isCollectionRoute = pathname === '/api/tasks';
  const match = pathname.match(/^\/api\/tasks\/([a-f\d]{24})(?:\/status)?$/i);
  if (!isCollectionRoute && !match) return false;

  const session = authenticate(req, res);
  if (!session) return true;
  const userId = new ObjectId(session.userId);
  const taskCollection = tasks(getDb());

  if (isCollectionRoute && req.method === 'GET') {
    const filter = { userId };
    if (searchParams.get('subject')) filter.subject = searchParams.get('subject');
    if (searchParams.get('priority')) filter.priority = searchParams.get('priority');
    if (searchParams.get('status')) filter.status = searchParams.get('status');
    if (searchParams.get('search')) {
      const escaped = searchParams.get('search').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ title: { $regex: escaped, $options: 'i' } }, { subject: { $regex: escaped, $options: 'i' } }];
    }
    const result = await taskCollection.find(filter).sort({ dueDate: 1, createdAt: -1 }).toArray();
    return sendJson(res, 200, { tasks: result });
  }

  if (isCollectionRoute && req.method === 'POST') {
    const body = await readJson(req);
    const parsed = parseTask(body);
    if (parsed.error) return sendJson(res, 400, { error: parsed.error });
    const now = new Date();
    const task = { ...parsed.value, userId, createdAt: now, updatedAt: now };
    const result = await taskCollection.insertOne(task);
    return sendJson(res, 201, { task: { ...task, _id: result.insertedId } });
  }

  if (isCollectionRoute) {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  const taskId = new ObjectId(match[1]);
  const isStatusRoute = pathname.endsWith('/status');
  const allowedMethods = isStatusRoute ? ['PATCH'] : ['GET', 'PUT', 'DELETE'];
  if (!allowedMethods.includes(req.method)) {
    res.setHeader('Allow', allowedMethods.join(', '));
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  const task = await taskCollection.findOne({ _id: taskId, userId });
  if (!task) return sendJson(res, 404, { error: 'Task not found.' });

  if (req.method === 'GET' && !isStatusRoute) return sendJson(res, 200, { task });
  if (req.method === 'PUT' && !isStatusRoute) {
    const parsed = parseTask(await readJson(req));
    if (parsed.error) return sendJson(res, 400, { error: parsed.error });
    const updatedAt = new Date();
    await taskCollection.updateOne({ _id: taskId, userId }, { $set: { ...parsed.value, updatedAt } });
    return sendJson(res, 200, { task: { ...task, ...parsed.value, updatedAt } });
  }
  if (req.method === 'PATCH' && isStatusRoute) {
    const body = await readJson(req);
    if (!statuses.has(body.status)) return sendJson(res, 400, { error: 'Choose a valid task status.' });
    const updatedAt = new Date();
    await taskCollection.updateOne({ _id: taskId, userId }, { $set: { status: body.status, updatedAt } });
    return sendJson(res, 200, { task: { ...task, status: body.status, updatedAt } });
  }
  if (req.method === 'DELETE' && !isStatusRoute) {
    await taskCollection.deleteOne({ _id: taskId, userId });
    return sendJson(res, 200, { message: 'Task deleted.' });
  }
  return sendJson(res, 405, { error: 'Method not allowed.' });
}

module.exports = { handleTasks };
