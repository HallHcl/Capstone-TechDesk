const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300,
  },
  link: {
    type: String,
    default: '/',
    trim: true,
    maxlength: 300,
  },
  level: {
    type: String,
    enum: ['info', 'warning', 'urgent'],
    default: 'info',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Announcement', announcementSchema);
