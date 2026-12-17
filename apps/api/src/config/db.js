import mongoose from 'mongoose';

// Only fields defined in a schema can be used in query filters.
mongoose.set('strictQuery', true);

export async function connectDb(uri) {
  // Fail after 5 seconds instead of hanging if MongoDB is not reachable.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectDb() {
  await mongoose.disconnect();
}

// readyState 1 means "connected".
export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}
