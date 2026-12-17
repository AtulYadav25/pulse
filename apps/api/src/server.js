import { config } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { createApp } from './app.js';

try {
  await connectDb(config.MONGODB_URI);
  console.log('Connected to MongoDB');
} catch (err) {
  console.error(`Could not connect to MongoDB: ${err.message}`);
  process.exit(1);
}

const app = createApp();
const server = app.listen(config.PORT, () => {
  console.log(`Pulse API listening on http://localhost:${config.PORT}`);
});

// Stop accepting requests, let in-flight ones finish, then close the DB connection.
// The evaluator loop is stopped here too once it exists (Step 2).
async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  await new Promise((resolve) => server.close(resolve));
  await disconnectDb();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
