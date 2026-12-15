const mongoose = require('mongoose');
const env = require('./env');

// Only fields defined in schemas can be used in queries.
// NoSQL-injection protection is done by the sanitize middleware + zod validation (all inputs are cast to plain strings/numbers).
mongoose.set('strictQuery', true);

async function connectDB(uri = env.MONGODB_URI) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  if (!env.isTest) console.log(`✅ MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
