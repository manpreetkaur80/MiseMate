import mongoose from 'mongoose';
import { TABLE_STATUS } from '../shared/constants/tableStatus.js';

const schema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  tableNumber: { type: Number, min: 1, required: true },
  capacity: { type: Number, min: 1, required: true },
  status: { type: String, enum: Object.values(TABLE_STATUS), default: TABLE_STATUS.AVAILABLE },
  // Bumped inside a transaction so two bookings for one table cannot both succeed.
  lockVersion: { type: Number, default: 0 },
  qrToken: { type: String, unique: true, sparse: true },
}, { timestamps: true });
schema.index({ restaurantId: 1, tableNumber: 1 }, { unique: true });

export default mongoose.model('Table', schema);
