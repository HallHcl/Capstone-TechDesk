const express = require('express');
const mongoose = require('mongoose');
const Announcement = require('../models/Announcement');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const ALLOWED_LEVELS = new Set(['info', 'warning', 'urgent']);

function isValidLink(link) {
  if (!link) return true;
  if (typeof link !== 'string') return false;
  const trimmed = link.trim();
  return trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed);
}

router.get('/announcements', async (req, res) => {
  try {
    const items = await Announcement.find({ isActive: true }).sort({ createdAt: -1 }).lean();
    return res.status(200).json(items);
  } catch (err) {
    return res.status(500).json({ message: 'ไม่สามารถโหลดประกาศระบบได้' });
  }
});

router.get('/admin/announcements', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const items = await Announcement.find().sort({ createdAt: -1 }).lean();
    return res.status(200).json(items);
  } catch (err) {
    return res.status(500).json({ message: 'ไม่สามารถโหลดรายการประกาศได้' });
  }
});

router.post('/admin/announcements', authenticate, requireRole('admin'), async (req, res) => {
  const { message, link, level, isActive } = req.body || {};

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ message: 'กรุณากรอกข้อความประกาศ' });
  }
  const trimmedMessage = message.trim();
  if (trimmedMessage.length > 300) {
    return res.status(400).json({ message: 'ข้อความประกาศต้องไม่เกิน 300 ตัวอักษร' });
  }

  const normalizedLink = typeof link === 'string' && link.trim() ? link.trim() : '/';
  if (!isValidLink(normalizedLink)) {
    return res.status(400).json({ message: 'ลิงก์ต้องขึ้นต้นด้วย / หรือ http(s):// เท่านั้น' });
  }

  const normalizedLevel = typeof level === 'string' ? level : 'info';
  if (!ALLOWED_LEVELS.has(normalizedLevel)) {
    return res.status(400).json({ message: 'ระดับประกาศต้องเป็น info, warning หรือ urgent' });
  }

  try {
    const now = new Date();
    const created = await Announcement.create({
      message: trimmedMessage,
      link: normalizedLink,
      level: normalizedLevel,
      isActive: isActive !== false,
      createdAt: now,
      updatedAt: now,
    });
    return res.status(201).json({ message: 'สร้างประกาศเรียบร้อยแล้ว', announcement: created });
  } catch (err) {
    console.error('Error creating announcement:', err.message);
    return res.status(500).json({ message: 'เกิดข้อผิดพลาดในการสร้างประกาศ' });
  }
});

router.put('/admin/announcements/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid announcement id' });
  }

  const { message, link, level, isActive } = req.body || {};
  const update = { updatedAt: new Date() };

  if (message !== undefined) {
    if (typeof message !== 'string' || !message.trim() || message.trim().length > 300) {
      return res.status(400).json({ message: 'ข้อความประกาศต้องมี 1-300 ตัวอักษร' });
    }
    update.message = message.trim();
  }

  if (link !== undefined) {
    const normalizedLink = typeof link === 'string' && link.trim() ? link.trim() : '/';
    if (!isValidLink(normalizedLink)) {
      return res.status(400).json({ message: 'ลิงก์ต้องขึ้นต้นด้วย / หรือ http(s):// เท่านั้น' });
    }
    update.link = normalizedLink;
  }

  if (level !== undefined) {
    if (typeof level !== 'string' || !ALLOWED_LEVELS.has(level)) {
      return res.status(400).json({ message: 'ระดับประกาศไม่ถูกต้อง' });
    }
    update.level = level;
  }

  if (isActive !== undefined) {
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ message: 'สถานะการแสดงผลไม่ถูกต้อง' });
    }
    update.isActive = isActive;
  }

  try {
    const updated = await Announcement.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    });
    if (!updated) {
      return res.status(404).json({ message: 'ไม่พบประกาศที่ต้องการแก้ไข' });
    }
    return res.status(200).json({ message: 'อัปเดตประกาศเรียบร้อยแล้ว', announcement: updated });
  } catch (err) {
    console.error('Error updating announcement:', err.message);
    return res.status(500).json({ message: 'เกิดข้อผิดพลาดในการอัปเดตประกาศ' });
  }
});

router.delete('/admin/announcements/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid announcement id' });
  }

  try {
    const deleted = await Announcement.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'ไม่พบประกาศที่ต้องการลบ' });
    }
    return res.status(200).json({ message: 'ลบประกาศเรียบร้อยแล้ว' });
  } catch (err) {
    console.error('Error deleting announcement:', err.message);
    return res.status(500).json({ message: 'เกิดข้อผิดพลาดในการลบประกาศ' });
  }
});

module.exports = router;
