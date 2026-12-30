import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
  quantityReceived: { type: Number, min: 0, required: true },
  quantityRemaining: { type: Number, min: 0, required: true },
  // null = cost unknown (e.g. a stock-count correction). Never invent one.
  purchaseCostPerUnit: { type: Number, min: 0, default: null },
  receivedAt: { type: Date, default: Date.now },
  expiryDate: Date,
  supplier: { type: String, trim: true },
}, { timestamps: true });
schema.index({ ingredientId: 1, expiryDate: 1 });

export default mongoose.model('InventoryBatch', schema);
