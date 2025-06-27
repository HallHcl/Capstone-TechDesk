const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const Ebook = require('../models/Ebook');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'ebooks');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] || '.bin';
    const randomName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, randomName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_EXT[file.mimetype]) {
      const err = new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WEBP และ GIF เท่านั้น');
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

function isSafeImageUrl(value) {
  if (value === undefined || value === null || value === '') {
    return true;
  }
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  if (trimmed.length > 1000) {
    return false;
  }
  return (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  );
}

function validateEbookPayload(body) {
  if (!body || typeof body !== 'object') {
    return { error: 'ข้อมูลไม่ถูกต้อง' };
  }

  const {
    title,
    description = '',
    category,
    coverImageUrl = '',
    isPublished = true,
    sortOrder = 0,
    pages = [],
  } = body;

  if (typeof title !== 'string' || !title.trim()) {
    return { error: 'กรุณาระบุชื่อ E-book' };
  }
  if (title.trim().length > 200) {
    return { error: 'ชื่อ E-book ยาวเกิน 200 ตัวอักษร' };
  }

  if (typeof category !== 'string' || !category.trim()) {
    return { error: 'กรุณาระบุหมวดหมู่ (Category)' };
  }
  if (category.trim().length > 100) {
    return { error: 'ชื่อหมวดหมู่ยาวเกิน 100 ตัวอักษร' };
  }

  if (typeof description !== 'string' || description.trim().length > 1000) {
    return { error: 'คำอธิบายต้องเป็นข้อความและไม่เกิน 1000 ตัวอักษร' };
  }

  if (!isSafeImageUrl(coverImageUrl)) {
    return { error: 'ลิงก์รูปหน้าปกต้องเป็น /uploads/... หรือ http(s):// เท่านั้น' };
  }

  if (typeof isPublished !== 'boolean') {
    return { error: 'สถานะการเผยแพร่ไม่ถูกต้อง' };
  }

  const parsedSortOrder = Number(sortOrder);
  if (!Number.isFinite(parsedSortOrder) || parsedSortOrder < -10000 || parsedSortOrder > 10000) {
    return { error: 'ลำดับการแสดงผลต้องเป็นตัวเลขระหว่าง -10000 ถึง 10000' };
  }

  if (!Array.isArray(pages)) {
    return { error: 'ข้อมูลหน้าหนังสือต้องเป็นรายการ (array)' };
  }

  if (pages.length > 200) {
    return { error: 'จำนวนหน้าหนังสือต้องไม่เกิน 200 หน้า' };
  }

  if (isPublished && pages.length === 0) {
    return { error: 'กรุณาเพิ่มเนื้อหาอย่างน้อย 1 หน้าก่อนเผยแพร่ E-book' };
  }

  const normalizedPages = [];
  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    if (!page || typeof page !== 'object') {
      return { error: `ข้อมูลหน้าที่ ${i + 1} ไม่ถูกต้อง` };
    }
    if (typeof page.title !== 'string' || !page.title.trim()) {
      return { error: `กรุณาระบุหัวข้อของหน้าที่ ${i + 1}` };
    }
    if (page.title.trim().length > 200) {
      return { error: `หัวข้อหน้าที่ ${i + 1} ยาวเกิน 200 ตัวอักษร` };
    }
    const content = page.content === undefined || page.content === null ? '' : page.content;
    if (typeof content !== 'string' || content.length > 10000) {
      return { error: `เนื้อหาหน้าที่ ${i + 1} ยาวเกิน 10000 ตัวอักษร` };
    }
    const imageUrl = page.imageUrl === undefined || page.imageUrl === null ? '' : page.imageUrl;
    if (!isSafeImageUrl(imageUrl)) {
      return { error: `ลิงก์รูปภาพหน้าที่ ${i + 1} ไม่ถูกต้อง` };
    }

    normalizedPages.push({
      title: page.title.trim(),
      content,
      imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
      isCover: Boolean(page.isCover),
    });
  }

  return {
    data: {
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      coverImageUrl: typeof coverImageUrl === 'string' ? coverImageUrl.trim() : '',
      isPublished,
      sortOrder: parsedSortOrder,
      pages: normalizedPages,
    },
  };
}

function formatSummary(doc) {
  return {
    _id: doc._id,
    title: doc.title,
    description: doc.description,
    category: doc.category,
    coverImageUrl: doc.coverImageUrl,
    isPublished: doc.isPublished,
    sortOrder: doc.sortOrder,
    pageCount: typeof doc.pageCount === 'number' ? doc.pageCount : (doc.pages?.length || 0),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// Public: list published E-books (summary only, no pages payload)
router.get('/ebooks', async (req, res) => {
  try {
    const match = { isPublished: true };
    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      match.category = req.query.category.trim();
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const escaped = req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      match.$or = [{ title: regex }, { description: regex }, { category: regex }];
    }

    const ebooks = await Ebook.aggregate([
      { $match: match },
      { $sort: { sortOrder: 1, createdAt: -1 } },
      {
        $project: {
          title: 1,
          description: 1,
          category: 1,
          coverImageUrl: 1,
          isPublished: 1,
          sortOrder: 1,
          createdAt: 1,
          updatedAt: 1,
          pageCount: { $size: { $ifNull: ['$pages', []] } },
        },
      },
    ]);

    return res.status(200).json(ebooks.map(formatSummary));
  } catch (err) {
    console.error('Error fetching public ebooks:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถโหลดรายการ E-book ได้' });
  }
});

// Public: get single published E-book with full pages
router.get('/ebooks/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid ebook id' });
  }

  try {
    const ebook = await Ebook.findOne({ _id: id, isPublished: true }).lean();
    if (!ebook) {
      return res.status(404).json({ message: 'ไม่พบ E-book ที่ต้องการ' });
    }
    return res.status(200).json(ebook);
  } catch (err) {
    console.error('Error fetching ebook detail:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถโหลดเนื้อหา E-book ได้' });
  }
});

// Admin: upload image for cover or page
router.post('/admin/ebooks/upload', authenticate, requireRole('admin'), (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'ขนาดไฟล์รูปภาพต้องไม่เกิน 5MB' });
      }
      return res.status(err.statusCode || 400).json({ message: err.message || 'อัปโหลดรูปภาพไม่สำเร็จ' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'กรุณาเลือกไฟล์รูปภาพ' });
    }
    return res.status(201).json({
      message: 'อัปโหลดรูปภาพเรียบร้อยแล้ว',
      url: `/uploads/ebooks/${req.file.filename}`,
    });
  });
});

// Admin: list all E-books (including drafts)
router.get('/admin/ebooks', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const ebooks = await Ebook.aggregate([
      { $sort: { sortOrder: 1, createdAt: -1 } },
      {
        $project: {
          title: 1,
          description: 1,
          category: 1,
          coverImageUrl: 1,
          isPublished: 1,
          sortOrder: 1,
          createdAt: 1,
          updatedAt: 1,
          pageCount: { $size: { $ifNull: ['$pages', []] } },
        },
      },
    ]);
    return res.status(200).json(ebooks.map(formatSummary));
  } catch (err) {
    console.error('Error fetching admin ebooks:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถโหลดรายการ E-book ได้' });
  }
});

// Admin: get single E-book (including drafts) for editing
router.get('/admin/ebooks/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid ebook id' });
  }

  try {
    const ebook = await Ebook.findById(id).lean();
    if (!ebook) {
      return res.status(404).json({ message: 'ไม่พบ E-book ที่ต้องการ' });
    }
    return res.status(200).json(ebook);
  } catch (err) {
    console.error('Error fetching admin ebook detail:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถโหลดข้อมูล E-book ได้' });
  }
});

// Admin: create E-book
router.post('/admin/ebooks', authenticate, requireRole('admin'), async (req, res) => {
  const { error, data } = validateEbookPayload(req.body);
  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const ebook = await Ebook.create({
      ...data,
      createdBy: req.user.id,
    });
    return res.status(201).json({ message: 'สร้าง E-book เรียบร้อยแล้ว', ebook });
  } catch (err) {
    console.error('Error creating ebook:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถสร้าง E-book ได้' });
  }
});

// Admin: update E-book
router.put('/admin/ebooks/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid ebook id' });
  }

  const { error, data } = validateEbookPayload(req.body);
  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const ebook = await Ebook.findByIdAndUpdate(
      id,
      { $set: data },
      { new: true, runValidators: true }
    );
    if (!ebook) {
      return res.status(404).json({ message: 'ไม่พบ E-book ที่ต้องการแก้ไข' });
    }
    return res.status(200).json({ message: 'บันทึกการแก้ไข E-book เรียบร้อยแล้ว', ebook });
  } catch (err) {
    console.error('Error updating ebook:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถแก้ไข E-book ได้' });
  }
});

// Admin: delete E-book
router.delete('/admin/ebooks/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid ebook id' });
  }

  try {
    const deleted = await Ebook.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'ไม่พบ E-book ที่ต้องการลบ' });
    }
    return res.status(200).json({ message: 'ลบ E-book เรียบร้อยแล้ว' });
  } catch (err) {
    console.error('Error deleting ebook:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถลบ E-book ได้' });
  }
});

module.exports = router;
