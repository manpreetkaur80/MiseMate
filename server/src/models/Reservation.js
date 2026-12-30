import mongoose from 'mongoose';

export const RESERVATION_STATUS = Object.freeze({ BOOKED: 'BOOKED', SEATED: 'SEATED', COMPLETED: 'COMPLETED', CANCELLED: 'CANCELLED' });

const schema = new mongoose.Schema({
  tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
  customerName: { type: String, trim: true, required: true },
  customerPhone: { type: String, trim: true, required: true },
  phoneKey: { type: String, required: true },
  partySize: { type: Number, min: 1, required: true },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
  status: { type: String, enum: Object.values(RESERVATION_STATUS), default: RESERVATION_STATUS.BOOKED },
  tokenHash: { type: String, required: true, unique: true, select: false },
}, { timestamps: true });
schema.index({ tableId: 1, startAt: 1 });

export default mongoose.model('Reservation', schema);
