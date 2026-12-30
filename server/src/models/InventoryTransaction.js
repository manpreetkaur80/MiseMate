import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
  batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryBatch' },
  type: { type: String, enum: ['PURCHASE', 'CONSUMPTION', 'WASTE', 'ADJUSTMENT', 'REVERSAL'], required: true },
  quantity: { type: Number, required: true }, // signed: + adds stock, - removes
  unit: { type: String, trim: true, required: true },
  unitCost: { type: Number, default: null },
  referenceType: { type: String, trim: true },
  referenceId: { type: String },
  idempotencyKey: { type: String, required: true, unique: true },
  note: { type: String, trim: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model('InventoryTransaction', schema);
