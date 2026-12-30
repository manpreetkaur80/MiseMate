import mongoose from 'mongoose';

export const WASTE_REASONS = ['EXPIRED', 'SPOILED', 'OVER_PREPARED', 'DAMAGED', 'PREPARATION_LOSS', 'OTHER'];

const schema = new mongoose.Schema({
  ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' },
  menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
  batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryBatch' },
  quantity: { type: Number, required: true, min: 0 },
  unit: { type: String, trim: true, required: true },
  reason: { type: String, enum: WASTE_REASONS, required: true },
  estimatedCost: { type: Number, default: null },
  costIsPartial: { type: Boolean, default: false },
  removedFromStock: { type: Boolean, default: true },
  note: { type: String, trim: true },
  requestId: { type: String, required: true, unique: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model('WasteRecord', schema);
