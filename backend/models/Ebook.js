const mongoose = require('mongoose');

const ebookPageSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      default: '',
      maxlength: 10000,
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    isCover: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const ebookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    coverImageUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    pages: {
      type: [ebookPageSchema],
      default: [],
    },
    createdBy: {
      type: Number,
      required: false,
    },
  },
  { timestamps: true }
);

ebookSchema.index({ isPublished: 1, sortOrder: 1, createdAt: -1 });

module.exports = mongoose.model('Ebook', ebookSchema);
