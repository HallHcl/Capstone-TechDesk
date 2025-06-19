const mongoose = require('mongoose');

const tickerItemSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 200 },
    to: { type: String, default: '/', trim: true, maxlength: 300 },
  },
  { _id: false }
);

const quickServiceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    to: { type: String, default: '/', trim: true, maxlength: 300 },
  },
  { _id: false }
);

const siteContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    tickerItems: { type: [tickerItemSchema], default: [] },
    hero: {
      badge: { type: String, default: '', trim: true, maxlength: 120 },
      title: { type: String, default: '', trim: true, maxlength: 200 },
      subtitle: { type: String, default: '', trim: true, maxlength: 500 },
      summaryTitle: { type: String, default: '', trim: true, maxlength: 120 },
      hotlineLabel: { type: String, default: '', trim: true, maxlength: 150 },
      hotlinePhone: { type: String, default: '', trim: true, maxlength: 50 },
    },
    quickServices: { type: [quickServiceSchema], default: [] },
    sections: {
      ebooksTitle: { type: String, default: '', trim: true, maxlength: 150 },
      ebooksSubtitle: { type: String, default: '', trim: true, maxlength: 300 },
      newsTitle: { type: String, default: '', trim: true, maxlength: 150 },
      newsSubtitle: { type: String, default: '', trim: true, maxlength: 300 },
    },
    footer: {
      servicesTitle: { type: String, default: '', trim: true, maxlength: 120 },
      contactTitle: { type: String, default: '', trim: true, maxlength: 120 },
      contactOrg: { type: String, default: '', trim: true, maxlength: 200 },
      contactDesc: { type: String, default: '', trim: true, maxlength: 300 },
      contactHours: { type: String, default: '', trim: true, maxlength: 150 },
      hotlineLabel: { type: String, default: '', trim: true, maxlength: 120 },
      hotlinePhone: { type: String, default: '', trim: true, maxlength: 50 },
      copyrightLeft: { type: String, default: '', trim: true, maxlength: 150 },
      copyrightRight: { type: String, default: '', trim: true, maxlength: 150 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SiteContent', siteContentSchema);
