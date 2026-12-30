import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  // unique: one review per order
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
  customerName: { type: String, trim: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, trim: true, maxlength: 500 },
  isVisible: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ isVisible: 1, createdAt: -1 });

export default mongoose.model('Review', schema);
