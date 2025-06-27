const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const { Parser } = require('json2csv');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const ALLOWED_STATUSES = Ticket.schema.path('status').enumValues;
const ALLOWED_PRIORITIES = Ticket.schema.path('priority').enumValues;
const CLOSED_STATUSES = new Set(['COMPLETED', 'CANCELLED']);

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'tickets');
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB for images & short videos
const ALLOWED_MIME_MAP = {
  'image/jpeg': { ext: '.jpg', type: 'image' },
  'image/png': { ext: '.png', type: 'image' },
  'image/webp': { ext: '.webp', type: 'image' },
  'image/gif': { ext: '.gif', type: 'image' },
  'video/mp4': { ext: '.mp4', type: 'video' },
  'video/webm': { ext: '.webm', type: 'video' },
  'video/quicktime': { ext: '.mov', type: 'video' },
};

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const info = ALLOWED_MIME_MAP[file.mimetype];
    const ext = info ? info.ext : '.bin';
    const randomName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, randomName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_MAP[file.mimetype]) {
      const err = new Error('รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WEBP, GIF) และวิดีโอ (MP4, WEBM, MOV) เท่านั้น');
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

function cleanupUploadedFile(file) {
  if (file?.path && fs.existsSync(file.path)) {
    fs.unlink(file.path, () => {});
  }
}

function handleOptionalUpload(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }
  return upload.single('attachment')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'ขนาดไฟล์แนบต้องไม่เกิน 25MB' });
      }
      return res.status(err.statusCode || 400).json({ message: err.message || 'อัปโหลดไฟล์แนบไม่สำเร็จ' });
    }
    return next();
  });
}

async function enrichTickets(tickets) {
  const list = Array.isArray(tickets) ? tickets : [tickets];
  const userIds = [
    ...new Set(
      list
        .flatMap((t) => [t?.userId, t?.assignedTo])
        .filter((id) => typeof id === 'number')
    ),
  ];
  const users = userIds.length
    ? await User.find({ id: { $in: userIds } }).select('id username').lean()
    : [];
  const usernameById = new Map(users.map((u) => [u.id, u.username]));

  const mapped = list.map((ticket) => {
    const obj = typeof ticket.toObject === 'function' ? ticket.toObject() : { ...ticket };
    return {
      ...obj,
      priority: obj.priority || 'MEDIUM',
      assignedTo: obj.assignedTo ?? null,
      reporterUsername: usernameById.get(obj.userId) || `User #${obj.userId}`,
      assigneeUsername:
        typeof obj.assignedTo === 'number'
          ? usernameById.get(obj.assignedTo) || `Admin #${obj.assignedTo}`
          : null,
    };
  });

  return Array.isArray(tickets) ? mapped : mapped[0];
}

router.get('/analytics', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const rawStatus = typeof req.query?.status === 'string' ? req.query.status.trim() : '';
    const filterQuery = {};
    if (rawStatus) {
      if (!ALLOWED_STATUSES.includes(rawStatus)) {
        return res.status(400).json({ message: 'Invalid status filter' });
      }
      filterQuery.status = rawStatus;
    }

    const [tickets, adminUsers] = await Promise.all([
      Ticket.find(filterQuery).lean(),
      User.find({ role: 'admin' }).select('id username isActive').lean(),
    ]);
    const adminById = new Map(adminUsers.map((u) => [u.id, u.username]));
    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;

    let openCount = 0;
    let overdueCount = 0;
    let completedCount = 0;
    let unassignedCount = 0;
    let awaitingAdminReplyCount = 0;
    let resolutionHoursSum = 0;
    let resolutionSamples = 0;

    const statusMap = new Map(ALLOWED_STATUSES.map((s) => [s, 0]));
    const issueTypeMap = new Map();
    const priorityMap = new Map(ALLOWED_PRIORITIES.map((p) => [p, 0]));
    const branchMap = new Map();
    const assigneeMap = new Map();

    // Seed all active admins into workload map so 0-ticket admins also appear
    for (const admin of adminUsers) {
      if (admin.isActive !== false) {
        assigneeMap.set(admin.id, {
          adminId: admin.id,
          username: admin.username,
          total: 0,
          open: 0,
          completed: 0,
        });
      }
    }

    // Prepare 14-day daily trend buckets (UTC date keys YYYY-MM-DD)
    const TREND_DAYS = 14;
    const trendBuckets = [];
    const trendByKey = new Map();
    for (let i = TREND_DAYS - 1; i >= 0; i -= 1) {
      const d = new Date(now - i * DAY_MS);
      const key = d.toISOString().slice(0, 10);
      const bucket = { date: key, created: 0, completed: 0 };
      trendBuckets.push(bucket);
      trendByKey.set(key, bucket);
    }

    for (const t of tickets) {
      const status = ALLOWED_STATUSES.includes(t.status) ? t.status : 'WAIT FOR ASSET';
      statusMap.set(status, (statusMap.get(status) || 0) + 1);

      const isClosed = CLOSED_STATUSES.has(status);
      if (!isClosed) {
        openCount += 1;
        const ageDays = Math.floor((now - new Date(t.createdAt).getTime()) / DAY_MS);
        if (ageDays > 3) overdueCount += 1;

        const replies = Array.isArray(t.replies) ? t.replies : [];
        if (replies.length > 0 && replies[replies.length - 1].senderRole === 'user') {
          awaitingAdminReplyCount += 1;
        }
      }

      if (status === 'COMPLETED') {
        completedCount += 1;
        const endTime = new Date(t.resolvedAt || t.updatedAt || t.createdAt).getTime();
        const startTime = new Date(t.createdAt).getTime();
        if (!Number.isNaN(endTime) && !Number.isNaN(startTime) && endTime >= startTime) {
          resolutionHoursSum += (endTime - startTime) / (1000 * 60 * 60);
          resolutionSamples += 1;
        }
        const resolvedKey = new Date(t.resolvedAt || t.updatedAt || t.createdAt)
          .toISOString()
          .slice(0, 10);
        if (trendByKey.has(resolvedKey)) {
          trendByKey.get(resolvedKey).completed += 1;
        }
      }

      if (t.createdAt) {
        const createdKey = new Date(t.createdAt).toISOString().slice(0, 10);
        if (trendByKey.has(createdKey)) {
          trendByKey.get(createdKey).created += 1;
        }
      }

      if (typeof t.assignedTo === 'number') {
        if (!assigneeMap.has(t.assignedTo)) {
          assigneeMap.set(t.assignedTo, {
            adminId: t.assignedTo,
            username: adminById.get(t.assignedTo) || `Admin #${t.assignedTo}`,
            total: 0,
            open: 0,
            completed: 0,
          });
        }
        const entry = assigneeMap.get(t.assignedTo);
        entry.total += 1;
        if (!isClosed) entry.open += 1;
        if (status === 'COMPLETED') entry.completed += 1;
      } else if (!isClosed) {
        unassignedCount += 1;
      }

      const issue = t.issueType || 'อื่นๆ';
      issueTypeMap.set(issue, (issueTypeMap.get(issue) || 0) + 1);

      const prio = ALLOWED_PRIORITIES.includes(t.priority) ? t.priority : 'MEDIUM';
      priorityMap.set(prio, (priorityMap.get(prio) || 0) + 1);

      const branch = t.branchCode || 'N/A';
      branchMap.set(branch, (branchMap.get(branch) || 0) + 1);
    }

    const byStatus = ALLOWED_STATUSES.map((status) => ({
      status,
      count: statusMap.get(status) || 0,
    }));

    const byIssueType = [...issueTypeMap.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    const byPriority = ALLOWED_PRIORITIES.map((priority) => ({
      priority,
      count: priorityMap.get(priority) || 0,
    }));

    const topBranches = [...branchMap.entries()]
      .map(([branchCode, count]) => ({ branchCode, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const byAssignee = [...assigneeMap.values()].sort((a, b) => b.total - a.total);

    const avgResolutionHours =
      resolutionSamples > 0 ? Math.round((resolutionHoursSum / resolutionSamples) * 10) / 10 : null;

    return res.status(200).json({
      total: tickets.length,
      openCount,
      overdueCount,
      completedCount,
      unassignedCount,
      awaitingAdminReplyCount,
      avgResolutionHours,
      byStatus,
      byIssueType,
      byPriority,
      topBranches,
      byAssignee,
      dailyTrend: trendBuckets,
    });
  } catch (err) {
    console.error('Error computing ticket analytics:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถคำนวณสถิติ Ticket ได้' });
  }
});

router.get('/export', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { status, issueType, priority, from, to } = req.query || {};
    const query = {};

    if (typeof status === 'string' && ALLOWED_STATUSES.includes(status)) {
      query.status = status;
    }
    if (typeof issueType === 'string' && issueType.trim()) {
      query.issueType = issueType.trim();
    }
    if (typeof priority === 'string' && ALLOWED_PRIORITIES.includes(priority)) {
      query.priority = priority;
    }
    if (from || to) {
      query.createdAt = {};
      if (from && !Number.isNaN(Date.parse(from))) {
        query.createdAt.$gte = new Date(from);
      }
      if (to && !Number.isNaN(Date.parse(to))) {
        query.createdAt.$lte = new Date(to);
      }
      if (Object.keys(query.createdAt).length === 0) {
        delete query.createdAt;
      }
    }

    const tickets = await Ticket.find(query).sort({ createdAt: -1 }).lean();
    const enriched = await enrichTickets(tickets);

    const rows = enriched.map((t) => ({
      ticketId: String(t._id),
      branchCode: t.branchCode || '',
      reporter: t.reporterUsername || '',
      assignee: t.assigneeUsername || 'ยังไม่มอบหมาย',
      issueType: t.issueType || '',
      priority: t.priority || 'MEDIUM',
      status: t.status || '',
      anydeskNumber: t.anydeskNumber || '',
      details: t.details || '',
      replyCount: Array.isArray(t.replies) ? t.replies.length : 0,
      createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : '',
      updatedAt: t.updatedAt ? new Date(t.updatedAt).toISOString() : '',
    }));

    const fields = [
      { label: 'Ticket ID', value: 'ticketId' },
      { label: 'Branch Code', value: 'branchCode' },
      { label: 'ผู้แจ้ง', value: 'reporter' },
      { label: 'ผู้รับผิดชอบ', value: 'assignee' },
      { label: 'ประเภทปัญหา', value: 'issueType' },
      { label: 'ความสำคัญ', value: 'priority' },
      { label: 'สถานะ', value: 'status' },
      { label: 'AnyDesk', value: 'anydeskNumber' },
      { label: 'รายละเอียด', value: 'details' },
      { label: 'จำนวนการตอบกลับ', value: 'replyCount' },
      { label: 'วันที่แจ้ง', value: 'createdAt' },
      { label: 'อัปเดตล่าสุด', value: 'updatedAt' },
    ];

    const parser = new Parser({ fields });
    const csv = `\uFEFF${parser.parse(rows)}`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="techdesk-tickets.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    console.error('Error exporting tickets CSV:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถส่งออกไฟล์ CSV ได้' });
  }
});

router.get('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const tickets = await Ticket.find().sort({ createdAt: -1 }).lean();
    const enriched = await enrichTickets(tickets);
    return res.status(200).json(enriched);
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching tickets' });
  }
});

router.get('/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid ticket id' });
  }

  try {
    const ticket = await Ticket.findById(id).lean();
    if (!ticket) {
      return res.status(404).json({ message: 'ไม่พบ Ticket ที่ต้องการ' });
    }
    const enriched = await enrichTickets(ticket);
    return res.status(200).json(enriched);
  } catch (err) {
    return res.status(500).json({ message: 'ไม่สามารถโหลดรายละเอียด Ticket ได้' });
  }
});

router.get('/user/:userId', authenticate, requireRole('user', 'admin'), async (req, res) => {
  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ message: 'Invalid userId' });
  }

  if (req.user.role === 'user' && targetUserId !== req.user.id) {
    return res.status(403).json({ message: "Forbidden: cannot read another user's tickets" });
  }

  try {
    const tickets = await Ticket.find({ userId: targetUserId }).sort({ createdAt: -1 });
    return res.status(200).json(tickets);
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch tickets' });
  }
});

router.post('/', authenticate, requireRole('user'), handleOptionalUpload, async (req, res) => {
  const { branchCode, anydeskNumber, details, issueType } = req.body || {};

  if (
    typeof branchCode !== 'string' ||
    typeof details !== 'string' ||
    typeof issueType !== 'string' ||
    !branchCode.trim() ||
    !details.trim() ||
    !issueType.trim()
  ) {
    cleanupUploadedFile(req.file);
    return res.status(400).json({ message: 'กรุณากรอกข้อมูลให้ครบถ้วน' });
  }

  if (
    branchCode.trim().length > 100 ||
    details.trim().length > 2000 ||
    issueType.trim().length > 100
  ) {
    cleanupUploadedFile(req.file);
    return res.status(400).json({ message: 'ข้อความยาวเกินกำหนด' });
  }

  let normalizedAnydesk = '';
  if (anydeskNumber !== undefined && anydeskNumber !== null && anydeskNumber !== '') {
    if (typeof anydeskNumber !== 'string' || anydeskNumber.trim().length > 100) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ message: 'หมายเลข AnyDesk ไม่ถูกต้อง' });
    }
    normalizedAnydesk = anydeskNumber.trim();
  }

  const fileInfo = req.file ? ALLOWED_MIME_MAP[req.file.mimetype] : null;
  const attachmentUrl = req.file ? `/uploads/tickets/${req.file.filename}` : null;
  const attachmentType = fileInfo ? fileInfo.type : null;

  try {
    const newTicket = new Ticket({
      branchCode: branchCode.trim(),
      anydeskNumber: normalizedAnydesk,
      details: details.trim(),
      issueType: issueType.trim(),
      userId: req.user.id,
      status: 'WAIT FOR ASSET',
      attachment: attachmentUrl,
      attachmentType,
      createdAt: new Date(),
    });

    await newTicket.save();
    return res.status(201).json({ message: 'Ticket ได้รับการส่งแล้ว!', ticket: newTicket });
  } catch (err) {
    cleanupUploadedFile(req.file);
    console.error('Error creating ticket:', err.message);
    return res.status(500).json({ message: 'เกิดข้อผิดพลาดในการสร้าง ticket' });
  }
});

router.put('/:id', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const { status, priority, assignedTo } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid ticket id' });
  }

  const update = { updatedAt: new Date() };

  if (status !== undefined) {
    if (typeof status !== 'string' || !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}`,
      });
    }
    update.status = status;
    update.resolvedAt = status === 'COMPLETED' ? new Date() : null;
  }

  if (priority !== undefined) {
    if (typeof priority !== 'string' || !ALLOWED_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        message: `Invalid priority. Allowed values: ${ALLOWED_PRIORITIES.join(', ')}`,
      });
    }
    update.priority = priority;
  }

  if (assignedTo !== undefined) {
    if (assignedTo === null || assignedTo === '') {
      update.assignedTo = null;
    } else {
      const assigneeId = Number(assignedTo);
      if (!Number.isInteger(assigneeId) || assigneeId <= 0) {
        return res.status(400).json({ message: 'Invalid assignedTo user id' });
      }
      const adminUser = await User.findOne({ id: assigneeId, role: 'admin' }).select('id').lean();
      if (!adminUser) {
        return res.status(400).json({ message: 'ไม่พบบัญชี Admin ที่ต้องการมอบหมาย' });
      }
      update.assignedTo = assigneeId;
    }
  }

  if (Object.keys(update).length === 1) {
    return res.status(400).json({ message: 'ไม่มีข้อมูลที่ต้องการอัปเดต' });
  }

  try {
    const updatedTicket = await Ticket.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    });

    if (!updatedTicket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const enriched = await enrichTickets(updatedTicket);
    return res.status(200).json({ message: 'อัปเดตข้อมูล Ticket เรียบร้อยแล้ว', ticket: enriched });
  } catch (err) {
    console.error('Error updating ticket:', err.message);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id/status', authenticate, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid ticket id' });
  }

  if (typeof status !== 'string' || !ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({
      message: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}`,
    });
  }

  try {
    const now = new Date();
    const updatedTicket = await Ticket.findByIdAndUpdate(
      id,
      { status, resolvedAt: status === 'COMPLETED' ? now : null, updatedAt: now },
      { new: true, runValidators: true }
    );

    if (!updatedTicket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const enriched = await enrichTickets(updatedTicket);
    return res.status(200).json({ message: 'Status updated', ticket: enriched });
  } catch (err) {
    console.error('Error updating ticket status:', err.message);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.post(
  '/:id/replies',
  authenticate,
  requireRole('user', 'admin'),
  handleOptionalUpload,
  async (req, res) => {
    const { id } = req.params;
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!mongoose.Types.ObjectId.isValid(id)) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ message: 'Invalid ticket id' });
    }

    if (!rawMessage && !req.file) {
      return res.status(400).json({ message: 'กรุณากรอกข้อความตอบกลับหรือแนบไฟล์' });
    }

    if (rawMessage.length > 2000) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ message: 'ข้อความตอบกลับต้องไม่เกิน 2000 ตัวอักษร' });
    }

    try {
      const ticket = await Ticket.findById(id);
      if (!ticket) {
        cleanupUploadedFile(req.file);
        return res.status(404).json({ message: 'Ticket not found' });
      }

      if (req.user.role === 'user' && ticket.userId !== req.user.id) {
        cleanupUploadedFile(req.file);
        return res.status(403).json({ message: "Forbidden: cannot reply to another user's ticket" });
      }

      const fileInfo = req.file ? ALLOWED_MIME_MAP[req.file.mimetype] : null;
      const attachmentUrl = req.file ? `/uploads/tickets/${req.file.filename}` : null;
      const attachmentType = fileInfo ? fileInfo.type : null;

      const now = new Date();
      ticket.replies.push({
        senderId: req.user.id,
        senderUsername: req.user.username,
        senderRole: req.user.role,
        message: rawMessage,
        attachment: attachmentUrl,
        attachmentType,
        createdAt: now,
      });
      ticket.updatedAt = now;
      await ticket.save();

      const addedReply = ticket.replies[ticket.replies.length - 1];
      const enriched = await enrichTickets(ticket);
      return res.status(201).json({
        message: 'ส่งข้อความตอบกลับเรียบร้อยแล้ว',
        reply: addedReply,
        ticket: enriched,
      });
    } catch (err) {
      cleanupUploadedFile(req.file);
      console.error('Error posting ticket reply:', err.message);
      return res.status(500).json({ message: 'เกิดข้อผิดพลาดในการส่งข้อความตอบกลับ' });
    }
  }
);

router.delete('/:id', (req, res) => {
  return res.status(405).json({ message: 'Ticket deletion is disabled in demo scope' });
});

module.exports = router;
