const express = require('express');
const mongoose = require('mongoose');
const Staff = require('../models/Staff');
const User = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

function normalizeResponsibilities(raw) {
  if (Array.isArray(raw)) {
    return [...new Set(raw.map((item) => String(item || '').trim()).filter(Boolean))].slice(0, 15);
  }
  if (typeof raw === 'string') {
    return [
      ...new Set(
        raw
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      ),
    ].slice(0, 15);
  }
  return [];
}

async function enrichStaff(items) {
  const list = Array.isArray(items) ? items : [items];
  const userIds = [...new Set(list.map((s) => s?.userId).filter((id) => typeof id === 'number'))];
  const users = userIds.length
    ? await User.find({ id: { $in: userIds } }).select('id username role isActive').lean()
    : [];
  const userMap = new Map(users.map((u) => [u.id, u]));

  const mapped = list.map((doc) => {
    const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
    const linked = typeof obj.userId === 'number' ? userMap.get(obj.userId) : null;
    return {
      ...obj,
      username: linked?.username || null,
      userRole: linked?.role || null,
    };
  });

  return Array.isArray(items) ? mapped : mapped[0];
}

async function validateStaffPayload(body, isPartial = false) {
  if (!body || typeof body !== 'object') {
    return { error: 'ข้อมูลไม่ถูกต้อง' };
  }

  const data = {};

  if (!isPartial || body.firstName !== undefined) {
    if (typeof body.firstName !== 'string' || !body.firstName.trim()) {
      return { error: 'กรุณากรอกชื่อ' };
    }
    if (body.firstName.trim().length > 80) return { error: 'ชื่อยาวเกิน 80 ตัวอักษร' };
    data.firstName = body.firstName.trim();
  }

  if (!isPartial || body.lastName !== undefined) {
    if (typeof body.lastName !== 'string' || !body.lastName.trim()) {
      return { error: 'กรุณากรอกนามสกุล' };
    }
    if (body.lastName.trim().length > 80) return { error: 'นามสกุลยาวเกิน 80 ตัวอักษร' };
    data.lastName = body.lastName.trim();
  }

  if (!isPartial || body.position !== undefined) {
    if (typeof body.position !== 'string' || !body.position.trim()) {
      return { error: 'กรุณากรอกตำแหน่ง' };
    }
    if (body.position.trim().length > 100) return { error: 'ตำแหน่งยาวเกิน 100 ตัวอักษร' };
    data.position = body.position.trim();
  }

  if (body.phone !== undefined) {
    if (typeof body.phone !== 'string' || body.phone.trim().length > 30) {
      return { error: 'เบอร์โทรศัพท์ยาวเกิน 30 ตัวอักษร' };
    }
    data.phone = body.phone.trim();
  } else if (!isPartial) {
    data.phone = '';
  }

  if (body.ext3cx !== undefined) {
    if (typeof body.ext3cx !== 'string' || body.ext3cx.trim().length > 20) {
      return { error: 'เบอร์ 3CX ต้องไม่เกิน 20 ตัวอักษร' };
    }
    data.ext3cx = body.ext3cx.trim();
  } else if (!isPartial) {
    data.ext3cx = '';
  }

  if (body.responsibilities !== undefined) {
    data.responsibilities = normalizeResponsibilities(body.responsibilities);
  } else if (!isPartial) {
    data.responsibilities = [];
  }

  if (body.isIntern !== undefined) {
    if (typeof body.isIntern !== 'boolean') return { error: 'สถานะนักศึกษาฝึกงานไม่ถูกต้อง' };
    data.isIntern = body.isIntern;
  } else if (!isPartial) {
    data.isIntern = false;
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') return { error: 'สถานะการใช้งานไม่ถูกต้อง' };
    data.isActive = body.isActive;
  } else if (!isPartial) {
    data.isActive = true;
  }

  if (body.userId !== undefined) {
    if (body.userId === null || body.userId === '') {
      data.userId = null;
    } else {
      const uid = Number(body.userId);
      if (!Number.isInteger(uid) || uid <= 0) {
        return { error: 'รหัส User (userId) ไม่ถูกต้อง' };
      }
      const userDoc = await User.findOne({ id: uid }).select('id').lean();
      if (!userDoc) {
        return { error: 'ไม่พบบัญชี User ที่ต้องการเชื่อมโยง' };
      }
      data.userId = uid;
    }
  }

  return { data };
}

// Authenticated users & admins: view active IT staff directory
router.get('/staff', authenticate, requireRole('user', 'admin'), async (req, res) => {
  try {
    const items = await Staff.find({ isActive: true })
      .sort({ isIntern: 1, ext3cx: 1, firstName: 1 })
      .lean();
    const enriched = await enrichStaff(items);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error('Error fetching staff directory:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถโหลดข้อมูลพนักงานได้' });
  }
});

// Admin: list all staff (including inactive)
router.get('/admin/staff', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const items = await Staff.find()
      .sort({ isIntern: 1, ext3cx: 1, firstName: 1 })
      .lean();
    const enriched = await enrichStaff(items);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error('Error fetching admin staff:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถโหลดรายชื่อพนักงานได้' });
  }
});

// Admin: create staff
router.post('/admin/staff', authenticate, requireRole('admin'), async (req, res) => {
  const { error, data } = await validateStaffPayload(req.body, false);
  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const created = await Staff.create(data);
    const enriched = await enrichStaff(created);
    return res.status(201).json({ message: 'เพิ่มข้อมูลพนักงานเรียบร้อยแล้ว', staff: enriched });
  } catch (err) {
    console.error('Error creating staff:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถเพิ่มข้อมูลพนักงานได้' });
  }
});

// Admin: update staff
router.put('/admin/staff/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid staff id' });
  }

  const { error, data } = await validateStaffPayload(req.body, true);
  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const updated = await Staff.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    });
    if (!updated) {
      return res.status(404).json({ message: 'ไม่พบข้อมูลพนักงานที่ต้องการแก้ไข' });
    }
    const enriched = await enrichStaff(updated);
    return res.status(200).json({ message: 'อัปเดตข้อมูลพนักงานเรียบร้อยแล้ว', staff: enriched });
  } catch (err) {
    console.error('Error updating staff:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถอัปเดตข้อมูลพนักงานได้' });
  }
});

// Admin: delete staff
router.delete('/admin/staff/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid staff id' });
  }

  try {
    const deleted = await Staff.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'ไม่พบข้อมูลพนักงานที่ต้องการลบ' });
    }
    return res.status(200).json({ message: 'ลบข้อมูลพนักงานเรียบร้อยแล้ว' });
  } catch (err) {
    console.error('Error deleting staff:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถลบข้อมูลพนักงานได้' });
  }
});

module.exports = router;
