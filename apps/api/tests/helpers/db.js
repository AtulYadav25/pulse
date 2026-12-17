import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../../src/config/db.js';

let mongod;

// Start a throwaway MongoDB in memory and connect Mongoose to it. Call in beforeAll.
export async function startTestDb() {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
}

// Disconnect and delete the in-memory database. Call in afterAll.
export async function stopTestDb() {
  await disconnectDb();
  await mongod?.stop();
}

// Empty every collection so tests do not affect each other. Call in afterEach.
export async function clearTestDb() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}
