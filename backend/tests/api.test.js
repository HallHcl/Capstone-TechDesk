const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env.local') });

const User = require('../models/User');
const Ticket = require('../models/Ticket');
const Ebook = require('../models/Ebook');
const Announcement = require('../models/Announcement');

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT) || 5000;
const BASE_URL = `http://${host}:${port}`;

let userToken = '';
let adminToken = '';
let demoUserId = null;
let createdTicketId = null;
let createdMediaTicketId = null;
let createdEbookId = null;
let uploadedFilePath = null;
let uploadedTicketFilePath = null;
let uploadedReplyFilePath = null;
let createdManagedUserId = null;
let createdAnnouncementId = null;
let fixtureUser = null;
let fixtureTicket = null;

async function apiRequest(method, routePath, { token, body } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${BASE_URL}${routePath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  const safeSummary = data && typeof data === 'object'
    ? JSON.stringify(data, (k, v) => (k === 'token' || k === 'password' ? '[REDACTED]' : v))
    : String(data);
  console.log(`[API] ${method} ${routePath} ${token ? '(auth: Bearer [REDACTED])' : '(no-auth)'} -> HTTP ${res.status} ${safeSummary.slice(0, 140)}`);
  return { status: res.status, data };
}

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  let candidateId = 800001;
  while (await User.findOne({ id: candidateId })) {
    candidateId += 1;
  }

  const fixturePasswordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);
  fixtureUser = await User.create({
    id: candidateId,
    username: `fixture_other_${Date.now()}`,
    password: fixturePasswordHash,
    role: 'user',
  });

  fixtureTicket = await Ticket.create({
    branchCode: 'BKK-999',
    anydeskNumber: '999888777',
    details: 'Fixture ticket belonging to another user',
    issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
    userId: fixtureUser.id,
    status: 'WAIT FOR ASSET',
  });
});

after(async () => {
  const ticketIdsToDelete = [createdTicketId, createdMediaTicketId, fixtureTicket?._id].filter(Boolean);
  if (ticketIdsToDelete.length > 0) {
    await Ticket.deleteMany({ _id: { $in: ticketIdsToDelete } });
  }
  if (fixtureUser?._id) {
    await User.deleteOne({ _id: fixtureUser._id });
  }
  if (createdEbookId) {
    await Ebook.deleteOne({ _id: createdEbookId });
  }
  if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
    fs.unlinkSync(uploadedFilePath);
  }
  if (uploadedTicketFilePath && fs.existsSync(uploadedTicketFilePath)) {
    fs.unlinkSync(uploadedTicketFilePath);
  }
  if (uploadedReplyFilePath && fs.existsSync(uploadedReplyFilePath)) {
    fs.unlinkSync(uploadedReplyFilePath);
  }
  if (createdManagedUserId) {
    await User.deleteOne({ id: createdManagedUserId });
  }
  if (createdAnnouncementId) {
    await Announcement.deleteOne({ _id: createdAnnouncementId });
  }
  await mongoose.disconnect();
});

test('1. Health check reports local MongoDB connected', async () => {
  const { status, data } = await apiRequest('GET', '/api/health');
  assert.equal(status, 200);
  assert.deepEqual(data, { status: 'ok', mongodb: 'connected' });
});

test('2. Login succeeds for demo User and demo Admin, rejects bad credentials', async () => {
  const badLogin = await apiRequest('POST', '/api/auth/login', {
    body: { username: process.env.DEMO_USER_USERNAME, password: 'wrong-password-check' },
  });
  assert.equal(badLogin.status, 401);

  const userRes = await apiRequest('POST', '/api/auth/login', {
    body: {
      username: process.env.DEMO_USER_USERNAME,
      password: process.env.DEMO_USER_PASSWORD,
    },
  });
  assert.equal(userRes.status, 200);
  assert.equal(typeof userRes.data.token, 'string');
  assert.ok(userRes.data.token.length > 20);
  assert.equal(userRes.data.user.role, 'user');
  assert.equal(userRes.data.user.username, process.env.DEMO_USER_USERNAME);
  userToken = userRes.data.token;
  demoUserId = userRes.data.user.userId;

  const adminRes = await apiRequest('POST', '/api/auth/login', {
    body: {
      username: process.env.DEMO_ADMIN_USERNAME,
      password: process.env.DEMO_ADMIN_PASSWORD,
    },
  });
  assert.equal(adminRes.status, 200);
  assert.equal(typeof adminRes.data.token, 'string');
  assert.equal(adminRes.data.user.role, 'admin');
  assert.equal(adminRes.data.user.username, process.env.DEMO_ADMIN_USERNAME);
  adminToken = adminRes.data.token;
});

test('3. Unauthenticated requests to Ticket endpoints return 401', async () => {
  const listAll = await apiRequest('GET', '/api/tickets');
  assert.equal(listAll.status, 401);

  const listOwn = await apiRequest('GET', `/api/tickets/user/${demoUserId}`);
  assert.equal(listOwn.status, 401);

  const createNoAuth = await apiRequest('POST', '/api/tickets', {
    body: {
      branchCode: 'BKK-001',
      details: 'No session test',
      issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
    },
  });
  assert.equal(createNoAuth.status, 401);

  const statusNoAuth = await apiRequest('PUT', `/api/tickets/${fixtureTicket._id}/status`, {
    body: { status: 'CHECKING' },
  });
  assert.equal(statusNoAuth.status, 401);
});

test('4. User creates text Ticket; backend enforces owner from verified identity and validates input', async () => {
  const invalidRes = await apiRequest('POST', '/api/tickets', {
    token: userToken,
    body: {
      branchCode: '   ',
      details: '',
      issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
    },
  });
  assert.equal(invalidRes.status, 400);

  const createRes = await apiRequest('POST', '/api/tickets', {
    token: userToken,
    body: {
      branchCode: 'BKK-101',
      anydeskNumber: '123456789',
      details: 'ปริ้นเตอร์ Epson พิมพ์ไม่ออกตามคู่มือหน้า 4',
      issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
      userId: fixtureUser.id, // Attempt to spoof another user's ID
    },
  });

  assert.equal(createRes.status, 201);
  assert.equal(createRes.data.ticket.userId, demoUserId);
  assert.equal(createRes.data.ticket.status, 'WAIT FOR ASSET');
  assert.equal(createRes.data.ticket.branchCode, 'BKK-101');
  createdTicketId = createRes.data.ticket._id;
});

test('5. User is forbidden (403) from reading other users\' tickets, listing all tickets, or updating status', async () => {
  const readOther = await apiRequest('GET', `/api/tickets/user/${fixtureUser.id}`, {
    token: userToken,
  });
  assert.equal(readOther.status, 403);

  const readAll = await apiRequest('GET', '/api/tickets', {
    token: userToken,
  });
  assert.equal(readAll.status, 403);

  const changeStatus = await apiRequest('PUT', `/api/tickets/${createdTicketId}/status`, {
    token: userToken,
    body: { status: 'COMPLETED' },
  });
  assert.equal(changeStatus.status, 403);
});

test('6. Admin reads tickets, rejects invalid status, updates status, and User re-reads updated status', async () => {
  const adminList = await apiRequest('GET', '/api/tickets', { token: adminToken });
  assert.equal(adminList.status, 200);
  assert.ok(Array.isArray(adminList.data));
  assert.ok(adminList.data.some((t) => String(t._id) === String(createdTicketId)));

  const badStatus = await apiRequest('PUT', `/api/tickets/${createdTicketId}/status`, {
    token: adminToken,
    body: { status: 'NOT_A_VALID_STATUS' },
  });
  assert.equal(badStatus.status, 400);

  const updateRes = await apiRequest('PUT', `/api/tickets/${createdTicketId}/status`, {
    token: adminToken,
    body: { status: 'WORK IN PROGRESS' },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.ticket.status, 'WORK IN PROGRESS');

  const userRefresh = await apiRequest('GET', `/api/tickets/user/${demoUserId}`, {
    token: userToken,
  });
  assert.equal(userRefresh.status, 200);
  const refreshedTicket = userRefresh.data.find((t) => String(t._id) === String(createdTicketId));
  assert.ok(refreshedTicket, 'Expected created ticket in user history');
  assert.equal(refreshedTicket.status, 'WORK IN PROGRESS');
});

test('7. Direct DELETE /api/tickets/:id is disabled (405) and preserves data', async () => {
  const delRes = await apiRequest('DELETE', `/api/tickets/${createdTicketId}`, {
    token: adminToken,
  });
  assert.equal(delRes.status, 405);

  const stillExists = await Ticket.findById(createdTicketId);
  assert.ok(stillExists);
});

test('8. E-book admin endpoints enforce auth (401) and admin role (403)', async () => {
  const noAuthList = await apiRequest('GET', '/api/admin/ebooks');
  assert.equal(noAuthList.status, 401);

  const userList = await apiRequest('GET', '/api/admin/ebooks', { token: userToken });
  assert.equal(userList.status, 403);

  const userCreate = await apiRequest('POST', '/api/admin/ebooks', {
    token: userToken,
    body: {
      title: 'Unauthorized Book',
      category: 'Test',
      isPublished: false,
      pages: [],
    },
  });
  assert.equal(userCreate.status, 403);
});

test('9. Admin CRUD E-book lifecycle: Draft hidden from public, Published visible with pages, upload image, and delete', async () => {
  // Reject invalid published book with 0 pages
  const emptyPub = await apiRequest('POST', '/api/admin/ebooks', {
    token: adminToken,
    body: {
      title: 'Empty Published',
      category: 'Notebook',
      isPublished: true,
      pages: [],
    },
  });
  assert.equal(emptyPub.status, 400);

  // Reject unsafe imageUrl
  const unsafeUrl = await apiRequest('POST', '/api/admin/ebooks', {
    token: adminToken,
    body: {
      title: 'Unsafe URL Book',
      category: 'Notebook',
      isPublished: false,
      coverImageUrl: 'javascript:alert(1)',
      pages: [],
    },
  });
  assert.equal(unsafeUrl.status, 400);

  // Upload a tiny valid PNG image
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  );
  const form = new FormData();
  form.append('image', new Blob([pngBytes], { type: 'image/png' }), 'test-pixel.png');
  const uploadRes = await fetch(`${BASE_URL}/api/admin/ebooks/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: form,
  });
  const uploadData = await uploadRes.json();
  assert.equal(uploadRes.status, 201);
  assert.ok(uploadData.url.startsWith('/uploads/ebooks/'));
  uploadedFilePath = path.join(__dirname, '..', uploadData.url.replace(/^\//, ''));

  const staticImgRes = await fetch(`${BASE_URL}${uploadData.url}`);
  assert.equal(staticImgRes.status, 200);

  // Create as Draft
  const createDraft = await apiRequest('POST', '/api/admin/ebooks', {
    token: adminToken,
    body: {
      title: 'Test Dynamic Ebook',
      description: 'Draft description',
      category: 'Network',
      coverImageUrl: uploadData.url,
      isPublished: false,
      pages: [
        { title: 'Page 1', content: 'Step 1\nStep 2', imageUrl: uploadData.url, isCover: false },
      ],
    },
  });
  assert.equal(createDraft.status, 201);
  createdEbookId = createDraft.data.ebook._id;

  // Public cannot see Draft in list or detail
  const publicListBefore = await apiRequest('GET', '/api/ebooks');
  assert.equal(publicListBefore.status, 200);
  assert.ok(!publicListBefore.data.some((b) => String(b._id) === String(createdEbookId)));

  const publicDetailDraft = await apiRequest('GET', `/api/ebooks/${createdEbookId}`);
  assert.equal(publicDetailDraft.status, 404);

  // Admin publishes and adds a second page
  const publishRes = await apiRequest('PUT', `/api/admin/ebooks/${createdEbookId}`, {
    token: adminToken,
    body: {
      title: 'Test Dynamic Ebook Published',
      description: 'Published description',
      category: 'Network',
      coverImageUrl: uploadData.url,
      isPublished: true,
      pages: [
        { title: 'Page 1', content: 'Step 1', imageUrl: uploadData.url, isCover: true },
        { title: 'Page 2', content: 'Step 2', imageUrl: '', isCover: false },
      ],
    },
  });
  assert.equal(publishRes.status, 200);
  assert.equal(publishRes.data.ebook.pages.length, 2);

  // Public list returns summary with pageCount=2 and no pages array
  const publicListAfter = await apiRequest('GET', '/api/ebooks?category=Network');
  assert.equal(publicListAfter.status, 200);
  const listed = publicListAfter.data.find((b) => String(b._id) === String(createdEbookId));
  assert.ok(listed);
  assert.equal(listed.pageCount, 2);
  assert.equal(listed.pages, undefined);

  // Public detail returns full pages
  const publicDetail = await apiRequest('GET', `/api/ebooks/${createdEbookId}`);
  assert.equal(publicDetail.status, 200);
  assert.equal(publicDetail.data.pages.length, 2);
  assert.equal(publicDetail.data.pages[0].title, 'Page 1');

  // Admin deletes ebook
  const deleteRes = await apiRequest('DELETE', `/api/admin/ebooks/${createdEbookId}`, {
    token: adminToken,
  });
  assert.equal(deleteRes.status, 200);
  const afterDelete = await apiRequest('GET', `/api/ebooks/${createdEbookId}`);
  assert.equal(afterDelete.status, 404);
  createdEbookId = null;
});

test('10. Public GET /api/news returns IT news articles from RSS feeds with valid shape', async () => {
  const newsRes = await apiRequest('GET', '/api/news');
  assert.equal(newsRes.status, 200);
  assert.ok(Array.isArray(newsRes.data.articles));
  assert.ok(newsRes.data.articles.length > 0, 'Expected at least 1 IT news article');
  const first = newsRes.data.articles[0];
  assert.equal(typeof first.title, 'string');
  assert.ok(first.url.startsWith('http'));
  assert.equal(typeof first.source, 'string');
  assert.ok(Array.isArray(newsRes.data.sources));
});

test('11. User creates Ticket with image attachment and backend rejects unsupported file types', async () => {
  // Reject unsupported text/plain file
  const badForm = new FormData();
  badForm.append('branchCode', 'BKK-200');
  badForm.append('details', 'Test invalid file');
  badForm.append('issueType', 'แจ้งปัญหาการใช้งานทั่วไป');
  badForm.append('attachment', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');

  const badRes = await fetch(`${BASE_URL}/api/tickets`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: badForm,
  });
  assert.equal(badRes.status, 400);

  // Accept valid PNG image attachment
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  );
  const goodForm = new FormData();
  goodForm.append('branchCode', 'BKK-201');
  goodForm.append('details', 'แนบภาพหน้าจอ Error ทดสอบ');
  goodForm.append('issueType', 'แจ้งปัญหาการใช้งานทั่วไป');
  goodForm.append('attachment', new Blob([pngBytes], { type: 'image/png' }), 'error.png');

  const goodRes = await fetch(`${BASE_URL}/api/tickets`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: goodForm,
  });
  const goodData = await goodRes.json();
  assert.equal(goodRes.status, 201);
  assert.ok(goodData.ticket.attachment.startsWith('/uploads/tickets/'));
  assert.equal(goodData.ticket.attachmentType, 'image');
  createdMediaTicketId = goodData.ticket._id;
  uploadedTicketFilePath = path.join(__dirname, '..', goodData.ticket.attachment.replace(/^\//, ''));

  const staticRes = await fetch(`${BASE_URL}${goodData.ticket.attachment}`);
  assert.equal(staticRes.status, 200);
});

test('12. Ticket two-way replies enforce auth/ownership and expose reporterUsername to admin', async () => {
  // Unauthenticated reply -> 401
  const noAuthReply = await apiRequest('POST', `/api/tickets/${createdTicketId}/replies`, {
    body: { message: 'Unauthenticated reply' },
  });
  assert.equal(noAuthReply.status, 401);

  // User replying to another user's ticket -> 403
  const otherUserReply = await apiRequest('POST', `/api/tickets/${fixtureTicket._id}/replies`, {
    token: userToken,
    body: { message: 'Should be forbidden' },
  });
  assert.equal(otherUserReply.status, 403);

  // Empty reply -> 400
  const emptyReply = await apiRequest('POST', `/api/tickets/${createdTicketId}/replies`, {
    token: adminToken,
    body: { message: '   ' },
  });
  assert.equal(emptyReply.status, 400);

  // Admin replies to ticket -> 201
  const adminReply = await apiRequest('POST', `/api/tickets/${createdTicketId}/replies`, {
    token: adminToken,
    body: { message: 'กำลังตรวจสอบให้ครับ รบกวนเปิด AnyDesk ทิ้งไว้' },
  });
  assert.equal(adminReply.status, 201);
  assert.equal(adminReply.data.reply.senderRole, 'admin');
  assert.equal(adminReply.data.ticket.replies.length, 1);

  // Ticket owner replies back -> 201
  const userReply = await apiRequest('POST', `/api/tickets/${createdTicketId}/replies`, {
    token: userToken,
    body: { message: 'เปิด AnyDesk เรียบร้อยแล้วครับ' },
  });
  assert.equal(userReply.status, 201);
  assert.equal(userReply.data.reply.senderRole, 'user');
  assert.equal(userReply.data.ticket.replies.length, 2);

  // Admin list includes reporterUsername and both replies
  const adminList = await apiRequest('GET', '/api/tickets', { token: adminToken });
  assert.equal(adminList.status, 200);
  const foundAdmin = adminList.data.find((t) => String(t._id) === String(createdTicketId));
  assert.ok(foundAdmin);
  assert.equal(foundAdmin.reporterUsername, process.env.DEMO_USER_USERNAME);
  assert.equal(foundAdmin.replies.length, 2);

  // User list includes both replies
  const userList = await apiRequest('GET', `/api/tickets/user/${demoUserId}`, { token: userToken });
  assert.equal(userList.status, 200);
  const foundUser = userList.data.find((t) => String(t._id) === String(createdTicketId));
  assert.ok(foundUser);
  assert.equal(foundUser.replies.length, 2);
});

test('13. Admin updates Ticket priority & assignee, posts reply with attachment, reads analytics & exports CSV', async () => {
  // Update priority and assign to demo_admin
  const adminMe = await apiRequest('GET', '/api/auth/me', { token: adminToken });
  const adminId = adminMe.data.user.userId;

  const updateMeta = await apiRequest('PUT', `/api/tickets/${createdTicketId}`, {
    token: adminToken,
    body: { priority: 'URGENT', assignedTo: adminId },
  });
  assert.equal(updateMeta.status, 200);
  assert.equal(updateMeta.data.ticket.priority, 'URGENT');
  assert.equal(updateMeta.data.ticket.assignedTo, adminId);
  assert.equal(updateMeta.data.ticket.assigneeUsername, process.env.DEMO_ADMIN_USERNAME);

  // Post reply with PNG image attachment
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  );
  const replyForm = new FormData();
  replyForm.append('message', 'แนบภาพขั้นตอนแก้ไข');
  replyForm.append('attachment', new Blob([pngBytes], { type: 'image/png' }), 'fix.png');

  const replyRes = await fetch(`${BASE_URL}/api/tickets/${createdTicketId}/replies`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: replyForm,
  });
  const replyData = await replyRes.json();
  assert.equal(replyRes.status, 201);
  assert.ok(replyData.reply.attachment.startsWith('/uploads/tickets/'));
  assert.equal(replyData.reply.attachmentType, 'image');
  uploadedReplyFilePath = path.join(__dirname, '..', replyData.reply.attachment.replace(/^\//, ''));

  // Single ticket detail endpoint for admin
  const detailRes = await apiRequest('GET', `/api/tickets/${createdTicketId}`, { token: adminToken });
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.data.branchCode, 'BKK-101');
  assert.equal(detailRes.data.reporterUsername, process.env.DEMO_USER_USERNAME);
  assert.equal(detailRes.data.assigneeUsername, process.env.DEMO_ADMIN_USERNAME);

  // Analytics endpoint
  const analyticsRes = await apiRequest('GET', '/api/tickets/analytics', { token: adminToken });
  assert.equal(analyticsRes.status, 200);
  assert.equal(typeof analyticsRes.data.total, 'number');
  assert.ok(Array.isArray(analyticsRes.data.topBranches));
  assert.ok(Array.isArray(analyticsRes.data.byPriority));
  assert.ok(Array.isArray(analyticsRes.data.byStatus));
  assert.ok(Array.isArray(analyticsRes.data.byAssignee));
  assert.ok(Array.isArray(analyticsRes.data.dailyTrend));
  assert.equal(analyticsRes.data.dailyTrend.length, 14);

  // Export CSV endpoint
  const csvRes = await fetch(`${BASE_URL}/api/tickets/export`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const csvText = await csvRes.text();
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.headers.get('content-type').includes('text/csv'));
  assert.ok(csvText.includes('Branch Code'));
  assert.ok(csvText.includes('BKK-101'));
});

test('14. Admin Users CRUD enforces role, self-protection, and deactivated login block', async () => {
  const userForbidden = await apiRequest('GET', '/api/admin/users', { token: userToken });
  assert.equal(userForbidden.status, 403);

  const uniqueUsername = `test_managed_${Date.now()}`;
  const createRes = await apiRequest('POST', '/api/admin/users', {
    token: adminToken,
    body: { username: uniqueUsername, password: 'Password123', role: 'user' },
  });
  assert.equal(createRes.status, 201);
  createdManagedUserId = createRes.data.user.id;

  // Admin cannot deactivate own account
  const adminMe = await apiRequest('GET', '/api/auth/me', { token: adminToken });
  const selfDeactivate = await apiRequest('PUT', `/api/admin/users/${adminMe.data.user.userId}`, {
    token: adminToken,
    body: { isActive: false },
  });
  assert.equal(selfDeactivate.status, 400);

  // Deactivate managed user -> login returns 403
  const deactivateRes = await apiRequest('PUT', `/api/admin/users/${createdManagedUserId}`, {
    token: adminToken,
    body: { isActive: false },
  });
  assert.equal(deactivateRes.status, 200);
  assert.equal(deactivateRes.data.user.isActive, false);

  const blockedLogin = await apiRequest('POST', '/api/auth/login', {
    body: { username: uniqueUsername, password: 'Password123' },
  });
  assert.equal(blockedLogin.status, 403);
});

test('15. Announcements CRUD works for Admin and public endpoint returns only active announcements', async () => {
  const createRes = await apiRequest('POST', '/api/admin/announcements', {
    token: adminToken,
    body: {
      message: 'แจ้งปิดปรับปรุงระบบเครือข่ายคืนวันเสาร์ 22:00 น.',
      link: '/news',
      level: 'warning',
      isActive: true,
    },
  });
  assert.equal(createRes.status, 201);
  createdAnnouncementId = createRes.data.announcement._id;

  const publicActive = await apiRequest('GET', '/api/announcements');
  assert.equal(publicActive.status, 200);
  assert.ok(publicActive.data.some((a) => String(a._id) === String(createdAnnouncementId)));

  const hideRes = await apiRequest('PUT', `/api/admin/announcements/${createdAnnouncementId}`, {
    token: adminToken,
    body: { isActive: false },
  });
  assert.equal(hideRes.status, 200);

  const publicHidden = await apiRequest('GET', '/api/announcements');
  assert.equal(publicHidden.status, 200);
  assert.ok(!publicHidden.data.some((a) => String(a._id) === String(createdAnnouncementId)));

  const delRes = await apiRequest('DELETE', `/api/admin/announcements/${createdAnnouncementId}`, {
    token: adminToken,
  });
  assert.equal(delRes.status, 200);
  createdAnnouncementId = null;
});

test('16. Public GET /api/site-content returns seeded content and Admin PUT /api/admin/site-content updates it', async () => {
  const pubRes = await apiRequest('GET', '/api/site-content');
  assert.equal(pubRes.status, 200);
  assert.ok(pubRes.data.hero?.title);
  assert.ok(Array.isArray(pubRes.data.tickerItems));
  assert.ok(Array.isArray(pubRes.data.quickServices));
  assert.ok(pubRes.data.footer?.hotlinePhone);

  // User role cannot update site content
  const forbiddenRes = await apiRequest('PUT', '/api/admin/site-content', {
    token: userToken,
    body: { hero: { title: 'Unauthorized' } },
  });
  assert.equal(forbiddenRes.status, 403);

  const originalTitle = pubRes.data.hero.title;
  const updateRes = await apiRequest('PUT', '/api/admin/site-content', {
    token: adminToken,
    body: { hero: { title: 'ศูนย์ช่วยเหลือไอที (ทดสอบ)' } },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.siteContent.hero.title, 'ศูนย์ช่วยเหลือไอที (ทดสอบ)');

  // Restore original title
  const restoreRes = await apiRequest('PUT', '/api/admin/site-content', {
    token: adminToken,
    body: { hero: { title: originalTitle } },
  });
  assert.equal(restoreRes.status, 200);
});

test('17. Staff directory requires login, enforces admin CRUD, and returns enriched staff list', async () => {
  const noAuth = await apiRequest('GET', '/api/staff');
  assert.equal(noAuth.status, 401);

  const userForbidden = await apiRequest('POST', '/api/admin/staff', {
    token: userToken,
    body: {
      firstName: 'Somchai',
      lastName: 'Test',
      position: 'IT Support',
      ext3cx: '199',
    },
  });
  assert.equal(userForbidden.status, 403);

  const createRes = await apiRequest('POST', '/api/admin/staff', {
    token: adminToken,
    body: {
      firstName: 'Somchai',
      lastName: 'Test',
      position: 'IT Support',
      ext3cx: '199',
      responsibilities: ['CCTV', 'Printer'],
      isIntern: false,
      isActive: true,
    },
  });
  assert.equal(createRes.status, 201);
  const staffId = createRes.data.staff._id;

  const userList = await apiRequest('GET', '/api/staff', { token: userToken });
  assert.equal(userList.status, 200);
  assert.ok(userList.data.some((s) => String(s._id) === String(staffId)));

  const updateRes = await apiRequest('PUT', `/api/admin/staff/${staffId}`, {
    token: adminToken,
    body: { ext3cx: '188', isIntern: true },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.staff.ext3cx, '188');
  assert.equal(updateRes.data.staff.isIntern, true);

  const delRes = await apiRequest('DELETE', `/api/admin/staff/${staffId}`, { token: adminToken });
  assert.equal(delRes.status, 200);
});
