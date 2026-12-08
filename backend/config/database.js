const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const { collection: users } = require('../models/User');
const { collection: tasks } = require('../models/Task');
const { collection: subjects } = require('../models/Subject');

const defaultSubjects = [
  'Java',
  'C Programming',
  'Data Structures',
  'Database Management System',
  'Software Engineering',
  'Computer Networks'
];

let client;
let database;

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured. Copy .env.example to .env and set it.');
  }

  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  database = client.db();

  const userCollection = users(database);
  const taskCollection = tasks(database);
  const subjectCollection = subjects(database);
  await Promise.all([
    userCollection.createIndex({ username: 1 }, { unique: true }),
    taskCollection.createIndex({ userId: 1, dueDate: 1 }),
    subjectCollection.createIndex({ userId: 1, name: 1 }, { unique: true })
  ]);

  let student = await userCollection.findOne({ username: 'student' });
  if (!student) {
    const passwordHash = await bcrypt.hash('study@123', 12);
    const result = await userCollection.insertOne({
      username: 'student',
      passwordHash,
      createdAt: new Date()
    });
    student = { _id: result.insertedId };
    console.log('Demo account created: student');
  } else if (await bcrypt.compare('Study@123', student.passwordHash)) {
    const passwordHash = await bcrypt.hash('study@123', 12);
    await userCollection.updateOne({ _id: student._id }, { $set: { passwordHash } });
  }

  await subjectCollection.bulkWrite(defaultSubjects.map(name => ({
    updateOne: {
      filter: { userId: student._id, name },
      update: { $setOnInsert: { userId: student._id, name, createdAt: new Date() } },
      upsert: true
    }
  })));
}

function getDb() {
  if (!database) throw new Error('Database connection is not ready.');
  return database;
}

async function closeDatabase() {
  if (client) await client.close();
  client = undefined;
  database = undefined;
}

module.exports = { ObjectId, closeDatabase, connectDatabase, getDb };
