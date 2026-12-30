// New collections only. No existing model is changed.
import mongoose from 'mongoose';

export const REPORT_TYPES = ['PLATE_LEFTOVER', 'PREPARATION', 'SURPLUS', 'OTHER'];
export const REPORT_UNITS = ['portions', 'pieces', 'g', 'kg', 'ml', 'L'];
export const DISPOSAL_METHODS = ['DONATED', 'COMPOSTED', 'RECYCLED', 'USED_OIL', 'DISCARDED'];

const common = {
  itemName: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 0 },
  unit: { type: String, enum: REPORT_UNITS, required: true },
  note: { type: String, trim: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  requestId: { type: String, required: true },
};

// A staff report is information for the Admin. It never changes stock.
const report = new mongoose.Schema({
  ...common,
  type: { type: String, enum: REPORT_TYPES, required: true },
  menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
  role: { type: String, required: true },
  estimatedCost: { type: Number, default: null },
  costIsPartial: { type: Boolean, default: false },
}, { timestamps: true });

const disposal = new mongoose.Schema({
  ...common,
  method: { type: String, enum: DISPOSAL_METHODS, required: true },
  partnerName: { type: String, trim: true },
  safetyChecked: { type: Boolean, default: false },
}, { timestamps: true });

// One record per submission, even if the same request arrives twice.
for (const schema of [report, disposal]) schema.index({ createdBy: 1, requestId: 1 }, { unique: true });

export const StaffWasteReport = mongoose.model('StaffWasteReport', report);
export const DisposalLog = mongoose.model('DisposalLog', disposal);
