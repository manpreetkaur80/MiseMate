import mongoose from 'mongoose';
import { ROLES } from '../shared/constants/roles.js';

const schema = new mongoose.Schema({
  name: { type: String, trim: true, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: Object.values(ROLES), required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('User', schema);
