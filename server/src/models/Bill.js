import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../shared/constants/paymentStatus.js';

const schema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
  subtotal: { type: Number, min: 0, required: true },
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, min: 0, required: true },
  razorpayOrderId: String,
  paymentStatus: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.UNPAID },
}, { timestamps: true });

export default mongoose.model('Bill', schema);
