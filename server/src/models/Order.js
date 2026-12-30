import mongoose from 'mongoose';
import { ORDER_STATUS } from '../shared/constants/orderStatus.js';

const schema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  orderNumber: { type: String, required: true, unique: true },
  tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
  customerName: { type: String, trim: true },
  customerPhone: { type: String, trim: true },
  source: { type: String, enum: ['WEBSITE', 'WAITER'], default: 'WEBSITE' },
  items: [{
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, trim: true, required: true },
    quantity: { type: Number, min: 1, required: true },
    unitPrice: { type: Number, min: 0, required: true },
    // Menu price before any offer, kept so the saving can be shown on the bill.
    originalPrice: { type: Number, min: 0 },
    notes: { type: String, trim: true },
  }],
  subtotal: { type: Number, min: 0, required: true },
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, min: 0, required: true },
  status: { type: String, enum: Object.values(ORDER_STATUS), default: ORDER_STATUS.PLACED },
  trackingTokenHash: { type: String, select: false },
  isDemo: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ status: 1, createdAt: -1 });

export default mongoose.model('Order', schema);
