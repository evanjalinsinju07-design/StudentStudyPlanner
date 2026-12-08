const { ObjectId, getDb } = require('../config/database');
const { collection: subjectCollection } = require('../models/Subject');
const { collection: tasks } = require('../models/Task');
const { authenticate } = require('../middleware/auth');
const { sendJson, readJson } = require('../lib/http');

async function handleSubjects(req, res, pathname) {
  const isCollectionRoute = pathname === '/api/subjects';
  const match = pathname.match(/^\/api\/subjects\/([a-f\d]{24})$/i);
  if (!isCollectionRoute && !match) return false;

  const session = authenticate(req, res);
  if (!session) return true;
  const database = getDb();
  const userId = new ObjectId(session.userId);
  const collection = subjectCollection(database);

  if (isCollectionRoute && req.method === 'GET') {
    const result = await collection.find({ userId }).sort({ name: 1 }).toArray();
    return sendJson(res, 200, { subjects: result });
  }
  if (isCollectionRoute && req.method === 'POST') {
    const body = await readJson(req);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 60) return sendJson(res, 400, { error: 'Subject name is required and must be 60 characters or fewer.' });
    const subject = { userId, name, createdAt: new Date() };
    try {
      const result = await collection.insertOne(subject);
      return sendJson(res, 201, { subject: { ...subject, _id: result.insertedId } });
    } catch (error) {
      if (error.code === 11000) return sendJson(res, 409, { error: 'That subject already exists.' });
      throw error;
    }
  }
  if (isCollectionRoute) {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const subjectId = new ObjectId(match[1]);
  const subject = await collection.findOne({ _id: subjectId, userId });
  if (!subject) return sendJson(res, 404, { error: 'Subject not found.' });

  if (req.method === 'PUT') {
    const body = await readJson(req);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 60) return sendJson(res, 400, { error: 'Subject name is required and must be 60 characters or fewer.' });
    try {
      await collection.updateOne({ _id: subjectId, userId }, { $set: { name, updatedAt: new Date() } });
      if (name !== subject.name) {
        await tasks(database).updateMany({ userId, subject: subject.name }, { $set: { subject: name, updatedAt: new Date() } });
      }
      return sendJson(res, 200, { subject: { ...subject, name } });
    } catch (error) {
      if (error.code === 11000) return sendJson(res, 409, { error: 'That subject already exists.' });
      throw error;
    }
  }
  if (req.method === 'DELETE') {
    await collection.deleteOne({ _id: subjectId, userId });
    return sendJson(res, 200, { message: 'Subject deleted.' });
  }
  res.setHeader('Allow', 'PUT, DELETE');
  return sendJson(res, 405, { error: 'Method not allowed.' });
}

module.exports = { handleSubjects };
