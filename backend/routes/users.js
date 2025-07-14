const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const ALLOWED_ROLES = new Set(['user', 'admin']);

function formatUser(user) {
  return {
    _id: user._id,
    id: user.id,
    username: user.username,
    role: user.role,
    isActive: user.isActive !== false,
    createdAt: user.createdAt || null,
  };
}

router.get('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ id: 1 }).lean();
    return res.status(200).json(users.map(formatUser));
  } catch (err) {
    console.error('Error listing users:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้' });
  }
});

router.post('/', authenticate, requireRole('admin'), async (req, res) => {
  const { username, password, role } = req.body || {};

  if (typeof username !== 'string' || !username.trim()) {
    return res.status(400).json({ message: 'กรุณากรอก Username' });
  }
  const normalizedUsername = username.trim();
  if (normalizedUsername.length < 3 || normalizedUsername.length > 50 || /\s/.test(normalizedUsername)) {
    return res.status(400).json({ message: 'Username ต้องมีความยาว 3-50 ตัวอักษรและไม่มีเว้นวรรค' });
  }

  if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
    return res.status(400).json({ message: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
  }

  const normalizedRole = typeof role === 'string' ? role.trim() : 'user';
  if (!ALLOWED_ROLES.has(normalizedRole)) {
    return res.status(400).json({ message: 'Role ต้องเป็น user หรือ admin เท่านั้น' });
  }

  try {
    const existing = await User.findOne({ username: normalizedUsername }).lean();
    if (existing) {
      return res.status(409).json({ message: 'Username นี้ถูกใช้งานแล้ว' });
    }

    const latest = await User.findOne().sort({ id: -1 }).select('id').lean();
    let nextId = Math.max(100001, (latest?.id || 100000) + 1);
    while (await User.findOne({ id: nextId }).select('_id').lean()) {
      nextId += 1;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      id: nextId,
      username: normalizedUsername,
      password: passwordHash,
      role: normalizedRole,
      isActive: true,
      createdAt: new Date(),
    });

    return res.status(201).json({
      message: 'สร้างบัญชีผู้ใช้งานเรียบร้อยแล้ว',
      user: formatUser(created),
    });
  } catch (err) {
    console.error('Error creating user:', err.message);
    return res.status(500).json({ message: 'เกิดข้อผิดพลาดในการสร้างบัญชีผู้ใช้งาน' });
  }
});

router.put('/:id', authenticate, requireRole('admin'), async (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ message: 'Invalid user id' });
  }

  const { role, isActive, password } = req.body || {};

  try {
    const user = await User.findOne({ id: targetId });
    if (!user) {
      return res.status(404).json({ message: 'ไม่พบบัญชีผู้ใช้งาน' });
    }

    if (role !== undefined) {
      if (typeof role !== 'string' || !ALLOWED_ROLES.has(role)) {
        return res.status(400).json({ message: 'Role ต้องเป็น user หรือ admin เท่านั้น' });
      }
      if (req.user.id === targetId && role !== 'admin') {
        return res.status(400).json({ message: 'ไม่สามารถลดสิทธิ์บัญชีของตัวเองได้' });
      }
      user.role = role;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        return res.status(400).json({ message: 'สถานะการใช้งานไม่ถูกต้อง' });
      }
      if (req.user.id === targetId && !isActive) {
        return res.status(400).json({ message: 'ไม่สามารถระงับบัญชีของตัวเองได้' });
      }
      user.isActive = isActive;
    }

    if (password !== undefined && password !== '') {
      if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
        return res.status(400).json({ message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
      }
      user.password = await bcrypt.hash(password, 10);
    }

    await user.save();
    return res.status(200).json({
      message: 'อัปเดตข้อมูลผู้ใช้งานเรียบร้อยแล้ว',
      user: formatUser(user),
    });
  } catch (err) {
    console.error('Error updating user:', err.message);
    return res.status(500).json({ message: 'เกิดข้อผิดพลาดในการอัปเดตผู้ใช้งาน' });
  }
});

module.exports = router;
