import mongoose from 'mongoose';

export const UNITS = ['g', 'kg', 'ml', 'L', 'pieces'];

const schema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  unit: { type: String, enum: UNITS, required: true },
  reorderLevel: { type: Number, min: 0, default: 0 },
  category: { type: String, trim: true },
}, { timestamps: true });

export default mongoose.model('Ingredient', schema);
