import mongoose from 'mongoose';
import { PAYMENT_STATUS, PAYMENT_METHODS } from '../shared/constants/paymentStatus.js';

const schema = new mongoose.Schema({
  billId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill', required: true },
  amount: { type: Number, min: 0, required: true },
  method: { type: String, enum: Object.values(PAYMENT_METHODS), required: true },
  status: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.PAID },
  reference: { type: String, trim: true },
  isDemo: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.model('Payment', schema);
