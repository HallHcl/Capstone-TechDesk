const mongoose = require('mongoose');

const ticketReplySchema = new mongoose.Schema(
  {
    senderId: {
      type: Number,
      required: true,
    },
    senderUsername: {
      type: String,
      required: true,
    },
    senderRole: {
      type: String,
      enum: ['user', 'admin'],
      required: true,
    },
    message: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    attachment: {
      type: String,
      default: null,
    },
    attachmentType: {
      type: String,
      enum: ['image', 'video', null],
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

// shortcut: embedded replies array, split into separate collection if tickets ever exceed ~500 replies
const ticketSchema = new mongoose.Schema({
  branchCode: {
    type: String,
    required: true,
  },
  anydeskNumber: {
    type: String,
    required: false,
  },
  details: {
    type: String,
    required: true,
  },
  issueType: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    default: 'WAIT FOR ASSET',
    enum: ['WAIT FOR ASSET', 'WORK IN PROGRESS', 'CHECKING', 'PENDING', 'CANCELLED', 'COMPLETED'],
  },
  priority: {
    type: String,
    default: 'MEDIUM',
    enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
  },
  assignedTo: {
    type: Number,
    default: null,
  },
  userId: {
    type: Number,
    required: true,
  },
  attachment: {
    type: String,
    required: false,
    default: null,
  },
  attachmentType: {
    type: String,
    enum: ['image', 'video', null],
    default: null,
  },
  replies: {
    type: [ticketReplySchema],
    default: [],
  },
  resolvedAt: {
    type: Date,
    default: null,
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

const Ticket = mongoose.model('Ticket', ticketSchema);

module.exports = Ticket;
