import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuCategory', required: true },
  name: { type: String, trim: true, required: true },
  slug: { type: String, trim: true, required: true },
  description: { type: String, trim: true },
  price: { type: Number, min: 0, required: true },
  image: { type: String, trim: true },
  // Special offer: percent off the price. 0 means no offer.
  offerPercent: { type: Number, min: 0, max: 90, default: 0 },
  // Last day of the offer as YYYY-MM-DD (restaurant time). Empty means no end date.
  offerEndsOn: { type: String, trim: true, default: '' },
  isAvailable: { type: Boolean, default: true },
  // isActive=false means removed from the menu; customer APIs must hide it.
  isActive: { type: Boolean, default: true },
  dietaryLabels: [{ type: String, trim: true }],
}, { timestamps: true });
schema.index({ restaurantId: 1, slug: 1 }, { unique: true });

export default mongoose.model('MenuItem', schema);
