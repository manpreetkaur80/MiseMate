import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, trim: true, required: true },
  description: { type: String, trim: true },
  logo: { type: String, trim: true },
  heroImage: { type: String, trim: true },
  address: { type: String, trim: true },
  phone: { type: String, trim: true },
  openingHours: { type: String, trim: true },
  contactDetails: { email: { type: String, trim: true }, mapLink: { type: String, trim: true } },
  socialLinks: {
    instagram: { type: String, trim: true }, facebook: { type: String, trim: true },
    youtube: { type: String, trim: true }, x: { type: String, trim: true }, whatsapp: { type: String, trim: true },
  },
  taxPercent: { type: Number, min: 0, max: 100, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('Restaurant', schema);
