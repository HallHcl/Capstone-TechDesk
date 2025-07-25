import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const dotenv = require('dotenv');
const axios = require('axios');
const mongoose = require('mongoose');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const API_BASE = process.env.MOCK_API_BASE || 'http://127.0.0.1:5000';
const MONGODB_URI = process.env.MONGODB_URI;
const DEFAULT_PASSWORD = process.env.MOCK_USER_PASSWORD || 'TechDesk#2026';

function assertLocalTargets() {
  const apiUrl = new URL(API_BASE);
  if (!['127.0.0.1', 'localhost'].includes(apiUrl.hostname)) {
    throw new Error(`Refusing non-local API_BASE: ${apiUrl.hostname}`);
  }
  if (!MONGODB_URI) {
    throw new Error('Missing MONGODB_URI in backend/.env.local');
  }
  const mongoUrl = new URL(MONGODB_URI);
  if (!['127.0.0.1', 'localhost'].includes(mongoUrl.hostname)) {
    throw new Error(`Refusing non-local MongoDB host: ${mongoUrl.hostname}`);
  }
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function weightedPick(items) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

const BRANCHES = [
  { value: 'BKK-01', weight: 18 },
  { value: 'BKK-02', weight: 14 },
  { value: 'BKK-03', weight: 11 },
  { value: 'CNX-01', weight: 10 },
  { value: 'CNX-02', weight: 8 },
  { value: 'HDY-01', weight: 8 },
  { value: 'KKC-01', weight: 7 },
  { value: 'NMA-01', weight: 6 },
  { value: 'PKT-01', weight: 6 },
  { value: 'RYG-01', weight: 5 },
  { value: 'CBR-01', weight: 4 },
  { value: 'UTP-01', weight: 3 },
];

const GENERAL_ISSUES = [
  'เครื่อง POS หน้าเคาน์เตอร์ค้างระหว่างคิดเงิน รีสตาร์ทแล้วยังช้ามาก',
  'เครื่องพิมพ์ใบเสร็จ (Thermal Printer) ไฟกระพริบสีส้ม พิมพ์ไม่ออก',
  'อินเทอร์เน็ตสาขาหลุดบ่อย เชื่อมต่อ Wi-Fi แล้วขึ้น No Internet',
  'เข้าใช้งานโปรแกรมระบบขายหน้าร้านไม่ได้ แจ้ง Error เชื่อมต่อฐานข้อมูลล้มเหลว',
  'เครื่องสแกนบาร์โค้ดยิงไม่ติด ไฟเลเซอร์ไม่ขึ้น ลองสลับพอร์ต USB แล้ว',
  'คอมพิวเตอร์แคชเชียร์ขึ้นจอฟ้า (Blue Screen) หลังอัปเดตระบบ',
  'ไม่สามารถ Login เข้าอีเมลองค์กรและระบบ ERP ได้ แจ้งรหัสผ่านหมดอายุ',
  'เครื่องพิมพ์เอกสารในออฟฟิศดึงกระดาษซ้อนและขึ้น Paper Jam ตลอด',
  'หน้าจอคอมพิวเตอร์กระพริบและดับเองเป็นระยะ ระหว่างเปิดใช้งาน',
  'โปรแกรมบัญชีเปิดไฟล์รายงาน Excel ไม่ได้ ค้างที่หน้า Loading',
  'VPN สาขาเชื่อมต่อไม่ได้ ทำให้ดึงข้อมูลสต็อกจากสำนักงานใหญ่ไม่ได้',
  'เสียงลำโพงแจ้งเตือนคิวหน้าร้านไม่ดัง ตรวจสอบสายแล้วปกติ',
];

const ASSET_ISSUES = [
  'ขอเบิกเมาส์ไร้สายทดแทนตัวเดิมที่คลิกซ้ายไม่ติด',
  'ขอเบิกคีย์บอร์ดใหม่ ปุ่มตัวเลข Numpad กดไม่ติดหลายปุ่ม',
  'ขอเบิกตลับหมึกเครื่องพิมพ์รุ่น LaserJet สำหรับเคาน์เตอร์บริการ',
  'ขอเปลี่ยนสาย LAN ความยาว 10 เมตร เนื่องจากสายเดิมชำรุดหักใน',
  'ขอเบิกหัวอ่านบาร์โค้ดสำรอง 1 เครื่อง สำหรับจุดรับสินค้า',
  'ขอเปลี่ยนแบตเตอรี่ UPS สำรองไฟ เนื่องจากมีเสียงร้องเตือนตลอด',
  'ขอเบิก Adapter Notebook 65W ตัวเดิมสายขาดบริเวณหัวชาร์จ',
  'ขอเบิกกระดาษความร้อน 80mm เพิ่มเติมสำหรับเครื่องพิมพ์ใบเสร็จ',
];

const ADMIN_FIRST_REPLIES = [
  'รับเรื่องแล้วครับ กำลังตรวจสอบอาการเบื้องต้น รบกวนเปิด AnyDesk ทิ้งไว้สักครู่ครับ',
  'สวัสดีครับ ทางทีม IT ได้รับ Ticket แล้ว ขอตรวจสอบ Log และรีโมตเข้าไปดูให้นะครับ',
  'รับทราบครับ เดี๋ยว Admin ประสานงานเช็คอุปกรณ์/สต็อกให้ครับ',
  'กำลังตรวจสอบให้ครับ ช่วงนี้หน้าเคาน์เตอร์สะดวกให้รีโมตเข้าเครื่องเลยไหมครับ?',
];

const USER_FOLLOWUP_REPLIES = [
  'เปิด AnyDesk ไว้ให้แล้วครับ สามารถรีโมตเข้ามาได้เลย',
  'ตอนนี้ลูกค้าเริ่มน้อยแล้วครับ สะดวกให้ตรวจสอบได้เลยครับ',
  'ลองรีสตาร์ทตามที่แจ้งแล้ว ยังพบอาการเดิมอยู่ครับ',
  'รบกวนช่วยเร่งตรวจสอบให้หน่อยนะครับ ต้องใช้เครื่องคิดเงินช่วงบ่าย',
];

const ADMIN_PROGRESS_REPLIES = [
  'รีโมตเข้าไปแก้ไข Driver และเคลียร์ Cache ให้เรียบร้อยแล้วครับ รบกวนลองทดสอบใช้งานดูอีกที',
  'ตรวจสอบพบว่าสายสัญญาณหลวมและตั้งค่า IP ใหม่ให้แล้ว ตอนนี้สถานะออนไลน์ปกติครับ',
  'จัดเตรียมอุปกรณ์สำรองเรียบร้อย กำลังจัดส่งไปยังสาขา คาดว่าถึงพรุ่งนี้ครับ',
  'อยู่ระหว่างรออัปเดตแพตช์ระบบจากส่วนกลาง จะแจ้งผลกลับอีกครั้งครับ',
];

const ADMIN_CLOSE_REPLIES = [
  'ดำเนินการแก้ไขเรียบร้อยแล้ว ทดสอบใช้งานได้ปกติ ขอปิด Ticket นี้นะครับ',
  'ส่งมอบอุปกรณ์และติดตั้งเรียบร้อยแล้วครับ หากพบปัญหาเพิ่มเติมแจ้งเข้ามาใหม่ได้ตลอดเลยครับ',
];

const USER_THANKS_REPLIES = [
  'ใช้งานได้ปกติแล้วครับ ขอบคุณมากครับ',
  'ได้รับและทดสอบเรียบร้อยแล้วครับ ขอบคุณทีม IT มากครับ',
];

const EBOOK_CATEGORIES = ['Notebook', 'Printer', 'Network', 'Software', 'General'];

const EBOOK_TOPICS = {
  Notebook: [
    'คู่มือการดูแลรักษาและทำความสะอาด Notebook ประจำสาขา',
    'วิธีแก้ไขปัญหา Notebook เปิดไม่ติดหรือแบตเตอรี่ชาร์จไม่เข้า',
    'แนวทางประหยัดพลังงานและยืดอายุการใช้งานแบตเตอรี่',
    'การเชื่อมต่อจอนอก (Dual Monitor) และปรับความละเอียดหน้าจอ',
    'วิธีตรวจสอบพื้นที่ Disk เต็มและลบไฟล์ชั่วคราวอย่างปลอดภัย',
    'การตั้งค่า Touchpad และปุ่มลัด Fn สำหรับพนักงานใหม่',
    'วิธีแก้ไขปัญหาเสียงไมโครโฟนและกล้องไม่ทำงานระหว่างประชุม',
    'ขั้นตอนการแจ้งซ่อมและสำรองข้อมูลก่อนส่งเคลม Notebook',
  ],
  Printer: [
    'คู่มือติดตั้ง Driver เครื่องพิมพ์ใบเสร็จ Thermal 80mm',
    'วิธีแก้ปัญหากระดาษติด (Paper Jam) สำหรับเครื่องพิมพ์เลเซอร์',
    'ขั้นตอนการเปลี่ยนตลับหมึกและผงหมึกอย่างถูกวิธี',
    'การตั้งค่า Shared Printer ผ่านเครือข่ายภายในสาขา',
    'วิธีแก้ไขเครื่องพิมพ์ขึ้นสถานะ Offline ใน Windows',
    'การ Calibrate สติ๊กเกอร์บาร์โค้ดเมื่อพิมพ์ไม่ตรงกรอบ',
    'แนวทางบำรุงรักษาหัวพิมพ์ความร้อนไม่ให้เกิดเส้นขาว',
    'ตารางตรวจสอบและทำความสะอาดเครื่องพิมพ์ประจำสัปดาห์',
  ],
  Network: [
    'คู่มือแก้ปัญหาเบื้องต้นเมื่ออินเทอร์เน็ตสาขาใช้งานไม่ได้',
    'ขั้นตอนการเชื่อมต่อ VPN เพื่อเข้าถึงระบบสำนักงานใหญ่',
    'วิธีตรวจสอบสาย LAN และไฟสถานะบน Switch / Router',
    'การเปลี่ยนรหัสผ่าน Wi-Fi สาขาและแยกเครือข่ายลูกค้ากับพนักงาน',
    'แนวทางทดสอบความเร็วอินเทอร์เน็ตและ Ping ก่อนแจ้ง IT',
    'วิธีรีสตาร์ท Router และ Access Point อย่างถูกขั้นตอน',
    'การตั้งค่า Static IP สำหรับเครื่อง POS และเครื่องพิมพ์เครือข่าย',
    'ข้อควรระวังด้านความปลอดภัยในการใช้งาน Wi-Fi สาธารณะ',
  ],
  Software: [
    'คู่มือการใช้งานระบบ POS เบื้องต้นสำหรับพนักงานหน้าร้าน',
    'วิธีเคลียร์ Cache และแก้ไข Error บนเบราว์เซอร์สำหรับเว็บองค์กร',
    'ขั้นตอนการตั้งค่าอีเมลองค์กรบนคอมพิวเตอร์และมือถือ',
    'คู่มือการใช้งานโปรแกรม AnyDesk เพื่อขอความช่วยเหลือจาก IT',
    'วิธีส่งออกรายงานยอดขายเป็นไฟล์ Excel และ PDF',
    'การจัดการรหัสผ่านและการเปิดใช้งาน 2FA อย่างปลอดภัย',
    'วิธีอัปเดตระบบปฏิบัติการและโปรแกรมป้องกันไวรัสประจำเดือน',
    'การแก้ปัญหาโปรแกรมค้างและใช้งาน Task Manager เบื้องต้น',
  ],
  General: [
    'คู่มือการแจ้งปัญหา IT Helpdesk ผ่านระบบ TechDesk',
    'ขั้นตอนการขอเบิกและส่งคืนอุปกรณ์ IT ประจำสาขา',
    'นโยบายความปลอดภัยไซเบอร์และการป้องกัน Phishing Email',
    'เช็กลิสต์เปิด-ปิดอุปกรณ์ IT ประจำวันก่อนปิดสาขา',
    'แนวทางปฏิบัติเมื่อเครื่องคอมพิวเตอร์สูญหายหรือเกิดอุบัติเหตุ',
    'คำศัพท์ IT พื้นฐานที่พนักงานสาขาควรรู้เพื่อสื่อสารได้รวดเร็ว',
    'คู่มือการใช้งานเครื่องสำรองไฟ (UPS) และปลั๊กพ่วงที่ได้มาตรฐาน',
    'ช่องทางติดต่อทีม IT Support และระดับความเร่งด่วน (SLA)',
  ],
};

async function login(username, password) {
  const res = await axios.post(`${API_BASE}/api/auth/login`, { username, password });
  return res.data;
}

async function ensureDemoAdmin() {
  const username = (process.env.DEMO_ADMIN_USERNAME || 'demo_admin').trim();
  const password = process.env.DEMO_ADMIN_PASSWORD;
  if (!password) {
    throw new Error('Missing DEMO_ADMIN_PASSWORD in backend/.env.local');
  }
  const auth = await login(username, password);
  return auth.token;
}

async function createOrLoginAccounts(adminToken, specs) {
  const existingRes = await axios.get(`${API_BASE}/api/admin/users`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const existingByName = new Map(existingRes.data.map((u) => [u.username, u]));

  const accounts = [];
  for (const spec of specs) {
    if (!existingByName.has(spec.username)) {
      await axios.post(
        `${API_BASE}/api/admin/users`,
        {
          username: spec.username,
          password: DEFAULT_PASSWORD,
          role: spec.role,
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
    } else {
      // Ensure password matches DEFAULT_PASSWORD for mock login
      const existing = existingByName.get(spec.username);
      await axios.put(
        `${API_BASE}/api/admin/users/${existing.id}`,
        { role: spec.role, isActive: true, password: DEFAULT_PASSWORD },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
    }

    const auth = await login(spec.username, DEFAULT_PASSWORD);
    accounts.push({
      id: auth.user.userId,
      username: auth.user.username,
      role: auth.user.role,
      token: auth.token,
    });
  }
  return accounts;
}

function buildRandomAnydesk() {
  if (Math.random() < 0.2) return '';
  return `${randInt(100, 999)} ${randInt(100, 999)} ${randInt(100, 999)}`;
}

function buildTimeline(daysAgo, status, replyCount) {
  const now = Date.now();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const baseDay = new Date(now - daysAgo * DAY_MS);
  baseDay.setHours(randInt(8, 18), randInt(0, 59), randInt(0, 59), 0);

  let createdAt = baseDay.getTime();
  if (createdAt > now - 30 * 60 * 1000) {
    createdAt = now - randInt(30, 180) * 60 * 1000;
  }

  let cursor = createdAt;
  const replyTimes = [];
  for (let i = 0; i < replyCount; i += 1) {
    const stepMs = randInt(15, 240) * 60 * 1000;
    cursor = Math.min(now - (replyCount - i) * 5 * 60 * 1000, cursor + stepMs);
    if (cursor <= createdAt) cursor = createdAt + (i + 1) * 5 * 60 * 1000;
    replyTimes.push(new Date(Math.min(cursor, now - 60 * 1000)));
  }

  let resolvedAt = null;
  let updatedAt = replyTimes.length > 0 ? replyTimes[replyTimes.length - 1] : new Date(createdAt);

  if (status === 'COMPLETED') {
    const closeMs = Math.min(now, updatedAt.getTime() + randInt(20, 360) * 60 * 1000);
    resolvedAt = new Date(closeMs);
    updatedAt = resolvedAt;
  } else if (status !== 'WAIT FOR ASSET') {
    const touchMs = Math.min(now, updatedAt.getTime() + randInt(10, 120) * 60 * 1000);
    updatedAt = new Date(touchMs);
  }

  return {
    createdAt: new Date(createdAt),
    updatedAt,
    resolvedAt,
    replyTimes,
  };
}

async function seedTickets(users, admins) {
  const TARGET_TICKETS = 120;
  const statusWeights = [
    { value: 'COMPLETED', weight: 45 },
    { value: 'WORK IN PROGRESS', weight: 20 },
    { value: 'WAIT FOR ASSET', weight: 15 },
    { value: 'CHECKING', weight: 10 },
    { value: 'PENDING', weight: 5 },
    { value: 'CANCELLED', weight: 5 },
  ];
  const priorityWeights = [
    { value: 'LOW', weight: 20 },
    { value: 'MEDIUM', weight: 45 },
    { value: 'HIGH', weight: 25 },
    { value: 'URGENT', weight: 10 },
  ];

  const backdateTasks = [];

  for (let i = 0; i < TARGET_TICKETS; i += 1) {
    const reporter = pick(users);
    const isAsset = Math.random() < 0.3;
    const issueType = isAsset ? 'เบิก/เปลี่ยนอุปกรณ์' : 'แจ้งปัญหาการใช้งานทั่วไป';
    const details = isAsset ? pick(ASSET_ISSUES) : pick(GENERAL_ISSUES);
    const branchCode = weightedPick(BRANCHES);
    const anydeskNumber = isAsset ? '' : buildRandomAnydesk();

    const createRes = await axios.post(
      `${API_BASE}/api/tickets`,
      { branchCode, anydeskNumber, details, issueType },
      { headers: { Authorization: `Bearer ${reporter.token}` } }
    );
    const ticketId = createRes.data.ticket._id;

    const status = weightedPick(statusWeights);
    const priority = weightedPick(priorityWeights);
    const daysAgo = randInt(0, 17);

    let assignedAdmin = null;
    if (status !== 'WAIT FOR ASSET' || Math.random() < 0.45) {
      assignedAdmin = pick(admins);
    }

    const adminActor = assignedAdmin || pick(admins);
    if (status !== 'WAIT FOR ASSET' || priority !== 'MEDIUM' || assignedAdmin) {
      await axios.put(
        `${API_BASE}/api/tickets/${ticketId}`,
        {
          status,
          priority,
          assignedTo: assignedAdmin ? assignedAdmin.id : null,
        },
        { headers: { Authorization: `Bearer ${adminActor.token}` } }
      );
    }

    // Build realistic user-admin replies
    const repliesToSend = [];
    if (status === 'COMPLETED') {
      repliesToSend.push({ actor: adminActor, message: pick(ADMIN_FIRST_REPLIES) });
      if (Math.random() < 0.7) {
        repliesToSend.push({ actor: reporter, message: pick(USER_FOLLOWUP_REPLIES) });
      }
      repliesToSend.push({ actor: adminActor, message: pick(ADMIN_CLOSE_REPLIES) });
      if (Math.random() < 0.5) {
        repliesToSend.push({ actor: reporter, message: pick(USER_THANKS_REPLIES) });
      }
    } else if (status === 'WORK IN PROGRESS' || status === 'CHECKING' || status === 'PENDING') {
      repliesToSend.push({ actor: adminActor, message: pick(ADMIN_FIRST_REPLIES) });
      repliesToSend.push({ actor: reporter, message: pick(USER_FOLLOWUP_REPLIES) });
      if (Math.random() < 0.45) {
        repliesToSend.push({ actor: adminActor, message: pick(ADMIN_PROGRESS_REPLIES) });
      }
      // ~40% leave last reply from user so awaitingAdminReplyCount is realistic
      if (Math.random() < 0.4 && repliesToSend[repliesToSend.length - 1].actor.role === 'admin') {
        repliesToSend.push({ actor: reporter, message: 'รบกวนอัปเดตสถานะเพิ่มเติมให้ด้วยนะครับ' });
      }
    } else if (status === 'WAIT FOR ASSET' && Math.random() < 0.35) {
      repliesToSend.push({ actor: adminActor, message: 'รับเรื่องแล้วครับ รอตรวจสอบสต็อกอุปกรณ์สักครู่' });
    } else if (status === 'CANCELLED') {
      repliesToSend.push({ actor: reporter, message: 'ตอนนี้ใช้งานได้ปกติแล้ว ขอยกเลิก Ticket นะครับ' });
      repliesToSend.push({ actor: adminActor, message: 'รับทราบครับ ดำเนินการยกเลิก Ticket ให้เรียบร้อยแล้ว' });
    }

    for (const r of repliesToSend) {
      await axios.post(
        `${API_BASE}/api/tickets/${ticketId}/replies`,
        { message: r.message },
        { headers: { Authorization: `Bearer ${r.actor.token}` } }
      );
    }

    const timeline = buildTimeline(daysAgo, status, repliesToSend.length);
    backdateTasks.push({ ticketId, timeline });
  }

  // Backdate timestamps in local MongoDB so 14-day trend and overdue SLA metrics are realistic
  await mongoose.connect(MONGODB_URI);
  try {
    const ticketsCol = mongoose.connection.collection('tickets');
    for (const item of backdateTasks) {
      const doc = await ticketsCol.findOne({ _id: new mongoose.Types.ObjectId(item.ticketId) });
      if (!doc) continue;

      const updatedReplies = Array.isArray(doc.replies)
        ? doc.replies.map((reply, idx) => ({
            ...reply,
            createdAt: item.timeline.replyTimes[idx] || item.timeline.updatedAt,
          }))
        : [];

      await ticketsCol.updateOne(
        { _id: doc._id },
        {
          $set: {
            createdAt: item.timeline.createdAt,
            updatedAt: item.timeline.updatedAt,
            resolvedAt: item.timeline.resolvedAt,
            replies: updatedReplies,
          },
        }
      );
    }
  } finally {
    await mongoose.disconnect();
  }

  return TARGET_TICKETS;
}

async function seedEbooks(admins) {
  let createdCount = 0;
  let sortOrder = 1;

  for (const category of EBOOK_CATEGORIES) {
    const topics = EBOOK_TOPICS[category];
    for (let i = 0; i < topics.length; i += 1) {
      const title = topics[i];
      const admin = pick(admins);
      const isPublished = !(i === topics.length - 1 && category !== 'General'); // 36 published, 4 drafts = 40 total
      const pageCount = randInt(3, 5);
      const pages = [];

      for (let p = 1; p <= pageCount; p += 1) {
        pages.push({
          title: p === 1 ? `บทนำ: ${title}` : `ขั้นตอนที่ ${p - 1}: แนวทางปฏิบัติและตรวจสอบ`,
          content:
            p === 1
              ? `คู่มือฉบับย่อสำหรับหมวดหมู่ ${category} เพื่อช่วยให้พนักงานประจำสาขาสามารถตรวจสอบและแก้ไขปัญหาเบื้องต้นได้ด้วยตนเองอย่างรวดเร็ว`
              : `1. ตรวจสอบสถานะอุปกรณ์และการเชื่อมต่อเบื้องต้นตามคู่มือ\n2. บันทึกข้อความ Error หรือหมายเลข AnyDesk ไว้หากต้องติดต่อทีม IT\n3. ปฏิบัติตามขั้นตอนมาตรฐานเพื่อลดเวลา Downtime ของสาขา`,
          imageUrl: '',
          isCover: p === 1,
        });
      }

      await axios.post(
        `${API_BASE}/api/admin/ebooks`,
        {
          title,
          description: `คู่มือมาตรฐานหมวด ${category} สำหรับการใช้งานและแก้ไขปัญหาเบื้องต้นประจำสาขา`,
          category,
          coverImageUrl: '',
          isPublished,
          sortOrder,
          pages,
        },
        { headers: { Authorization: `Bearer ${admin.token}` } }
      );

      sortOrder += 1;
      createdCount += 1;
    }
  }

  return createdCount;
}

async function seedAnnouncements(admins) {
  const announcements = [
    {
      message: 'แจ้งปิดปรับปรุงระบบเครือข่ายและ VPN สำนักงานใหญ่ วันเสาร์ 23:00 - 02:00 น. อาจกระทบการดึงข้อมูลสาขาชั่วคราว',
      link: '/news',
      level: 'urgent',
      isActive: true,
    },
    {
      message: 'อัปเดตคู่มือ E-book การตั้งค่าเครื่องพิมพ์ใบเสร็จ Thermal 80mm และวิธีแก้ปัญหา Paper Jam ฉบับใหม่แล้ว',
      link: '/ebooks',
      level: 'info',
      isActive: true,
    },
    {
      message: 'ช่วงเวลา 12:00 - 13:00 น. อาจมีการตอบกลับ Ticket ช้ากว่าปกติเล็กน้อย กรุณาระบุ AnyDesk ทิ้งไว้เพื่อให้ทีม IT รีโมตช่วยเหลือได้ทันที',
      link: '/user-dashboard',
      level: 'warning',
      isActive: true,
    },
    {
      message: 'เปิดให้บริการระบบแจ้งเบิก/เปลี่ยนอุปกรณ์ IT ออนไลน์ผ่านหน้าสร้าง Ticket แล้ว เลือกประเภท "เบิก/เปลี่ยนอุปกรณ์" ได้เลย',
      link: '/user-dashboard',
      level: 'info',
      isActive: true,
    },
    {
      message: 'แจ้งเตือนการอัปเดต Windows Security Patch ประจำเดือน (ประกาศเก่า - ปิดการแสดงผลแล้ว)',
      link: '/',
      level: 'warning',
      isActive: false,
    },
  ];

  const existingRes = await axios.get(`${API_BASE}/api/admin/announcements`, {
    headers: { Authorization: `Bearer ${admins[0].token}` },
  });
  const existingMessages = new Set(existingRes.data.map((a) => a.message));

  let createdCount = 0;
  for (const item of announcements) {
    if (existingMessages.has(item.message)) continue;
    const admin = pick(admins);
    await axios.post(`${API_BASE}/api/admin/announcements`, item, {
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    createdCount += 1;
  }
  return createdCount;
}

async function seedStaff(adminToken, staffAccounts) {
  const existingRes = await axios.get(`${API_BASE}/api/admin/staff`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const existingKeys = new Set(existingRes.data.map((s) => `${s.firstName}|${s.lastName}`));

  const staffSpecs = [
    {
      username: 'it_admin01',
      firstName: 'Kittipong',
      lastName: 'Wongsuwan',
      position: 'Senior IT Support Lead',
      phone: '081-412-1001',
      ext3cx: '101',
      responsibilities: ['Network/VPN', 'CCTV', 'POS/Software'],
      isIntern: false,
    },
    {
      username: 'it_admin02',
      firstName: 'Natthida',
      lastName: 'Chanpen',
      position: 'IT Support Specialist',
      phone: '081-412-1002',
      ext3cx: '102',
      responsibilities: ['Printer', 'Notebook', 'POS/Software'],
      isIntern: false,
    },
    {
      username: 'it_admin03',
      firstName: 'Thanakorn',
      lastName: 'Srisawat',
      position: 'Network & CCTV Technician',
      phone: '081-412-1003',
      ext3cx: '103',
      responsibilities: ['CCTV', 'Network/VPN'],
      isIntern: false,
    },
    {
      username: 'it_admin04',
      firstName: 'Piyaporn',
      lastName: 'Rattanakul',
      position: 'IT Asset & Helpdesk Officer',
      phone: '081-412-1004',
      ext3cx: '104',
      responsibilities: ['เบิก/เปลี่ยนอุปกรณ์', 'Notebook', 'Printer'],
      isIntern: false,
    },
    {
      username: 'it_admin05',
      firstName: 'Phakphum',
      lastName: 'Charoensuk',
      position: 'System & POS Support',
      phone: '081-412-1005',
      ext3cx: '105',
      responsibilities: ['POS/Software', 'Printer', 'เบิก/เปลี่ยนอุปกรณ์'],
      isIntern: false,
    },
    {
      username: 'it_intern01',
      firstName: 'Siraphop',
      lastName: 'Boonmee',
      position: 'นักศึกษาฝึกงาน (IT Support)',
      phone: '089-720-2001',
      ext3cx: '106',
      responsibilities: ['Notebook', 'Printer'],
      isIntern: true,
    },
    {
      username: 'it_intern02',
      firstName: 'Arisa',
      lastName: 'Kaewmanee',
      position: 'นักศึกษาฝึกงาน (IT Asset & Helpdesk)',
      phone: '089-720-2002',
      ext3cx: '107',
      responsibilities: ['เบิก/เปลี่ยนอุปกรณ์', 'CCTV'],
      isIntern: true,
    },
  ];

  const byUsername = new Map(staffAccounts.map((a) => [a.username, a]));
  let createdCount = 0;

  for (const spec of staffSpecs) {
    const key = `${spec.firstName}|${spec.lastName}`;
    if (existingKeys.has(key)) continue;
    const linked = byUsername.get(spec.username);
    await axios.post(
      `${API_BASE}/api/admin/staff`,
      {
        firstName: spec.firstName,
        lastName: spec.lastName,
        position: spec.position,
        phone: spec.phone,
        ext3cx: spec.ext3cx,
        responsibilities: spec.responsibilities,
        isIntern: spec.isIntern,
        isActive: true,
        userId: linked ? linked.id : null,
      },
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    createdCount += 1;
  }
  return createdCount;
}

async function main() {
  assertLocalTargets();
  const onlyArg = process.argv.find((arg) => arg.startsWith('--only='))?.split('=')[1] || '';

  const bootstrapAdminToken = await ensureDemoAdmin();

  const adminSpecs = Array.from({ length: 6 }, (_, idx) => ({
    username: `it_admin${String(idx + 1).padStart(2, '0')}`,
    role: 'admin',
  }));
  const userSpecs = Array.from({ length: 30 }, (_, idx) => ({
    username: `branch_u${String(idx + 1).padStart(2, '0')}`,
    role: 'user',
  }));

  const admins = await createOrLoginAccounts(bootstrapAdminToken, adminSpecs);
  const users = await createOrLoginAccounts(bootstrapAdminToken, userSpecs);
  const interns = await createOrLoginAccounts(bootstrapAdminToken, [
    { username: 'it_intern01', role: 'user' },
    { username: 'it_intern02', role: 'user' },
  ]);
  console.log(`Ready accounts: ${users.length} users, ${admins.length} admins, ${interns.length} interns`);

  if (!onlyArg || onlyArg === 'tickets') {
    const ticketCount = await seedTickets(users, admins);
    console.log(`Created & backdated tickets: ${ticketCount}`);
  }

  if (!onlyArg || onlyArg === 'ebooks') {
    const ebookCount = await seedEbooks(admins);
    console.log(`Created ebooks: ${ebookCount}`);
  }

  if (!onlyArg || onlyArg === 'announcements') {
    const announcementCount = await seedAnnouncements(admins);
    console.log(`Created announcements: ${announcementCount}`);
  }

  if (!onlyArg || onlyArg === 'staff') {
    const staffCount = await seedStaff(bootstrapAdminToken, [...admins, ...interns]);
    console.log(`Created staff: ${staffCount}`);
  }
}

main().catch((err) => {
  const msg = err?.response?.data?.message || err.message;
  console.error('Seed mock API error:', msg);
  process.exit(1);
});
