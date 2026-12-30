// Testing aid until the kitchen module exists: node scripts/fake-kitchen.js
// Marks every ACCEPTED or PREPARING order as READY.
import mongoose from 'mongoose';
import { assertEnv } from '../src/config/env.js';
import { connectDb } from '../src/config/db.js';
import Order from '../src/models/Order.js';

assertEnv();
await connectDb();
const { modifiedCount } = await Order.updateMany({ status: { $in: ['ACCEPTED', 'PREPARING'] } }, { status: 'READY' });
console.log(`Marked ${modifiedCount} order(s) READY`);
await mongoose.disconnect();
