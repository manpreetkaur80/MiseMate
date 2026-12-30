import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  name: { type: String, trim: true, required: true },
  slug: { type: String, trim: true, required: true },
  description: { type: String, trim: true },
  image: { type: String, trim: true },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ restaurantId: 1, slug: 1 }, { unique: true });

export default mongoose.model('MenuCategory', schema);
