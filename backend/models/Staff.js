const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    position: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, default: '', trim: true, maxlength: 30 },
    ext3cx: { type: String, default: '', trim: true, maxlength: 20 },
    responsibilities: { type: [String], default: [] },
    isIntern: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    userId: { type: Number, default: null },
  },
  { timestamps: true }
);

staffSchema.index({ isActive: 1, isIntern: 1, ext3cx: 1 });

module.exports = mongoose.model('Staff', staffSchema);
