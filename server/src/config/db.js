import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDb(uri = env.mongoUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  // Build every collection and index up front (needed before transactions).
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}
