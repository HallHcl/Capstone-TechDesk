const express = require('express');
const SiteContent = require('../models/SiteContent');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

const DEFAULT_SITE_CONTENT = {
  key: 'default',
  tickerItems: [
    { label: 'เปิดอ่านคลังคู่มือ E-book ทั้งหมด', to: '/ebooks' },
    { label: 'แจ้งปัญหา IT ออนไลน์ผ่านระบบ Ticket', to: '/user-dashboard' },
    { label: 'ติดตามสถานะงานซ่อมแบบเรียลไทม์', to: '/user-dashboard' },
    { label: 'ทีม IT Support พร้อมดูแลทุกสาขาทั่วไทย', to: '/' },
  ],
  hero: {
    badge: 'TechDesk IT Support Portal',
    title: 'ศูนย์ช่วยเหลือด้านไอทีครบวงจร',
    subtitle:
      'เปิดอ่านคลังคู่มือ E-book อุปกรณ์สำนักงาน อัปเดตข่าวสารเทคโนโลยีล่าสุด หรือส่ง Ticket แจ้งปัญหาให้ทีม IT Support ติดตามสถานะได้ทันที',
    summaryTitle: 'ภาพรวมข้อมูลในระบบ',
    hotlineLabel: 'สายด่วน IT Helpdesk (จ.–ศ. 08:30–17:30)',
    hotlinePhone: '02-857-8888',
  },
  quickServices: [
    {
      title: 'คลังคู่มือ E-book',
      description: 'เปิดอ่านแบบพลิกหน้า ค้นหาสารบัญ และดาวน์โหลดเป็น PDF ได้ทันที',
      to: '/ebooks',
    },
    {
      title: 'ข่าวสาร IT และเทคโนโลยี',
      description: 'อัปเดตข่าวสารไอที ความปลอดภัยไซเบอร์ และเทคโนโลยีจากแหล่งข่าวไทย',
      to: '/news',
    },
    {
      title: 'แจ้งปัญหา IT (Ticket)',
      description: 'ส่งเรื่องแจ้งซ่อม เบิกอุปกรณ์ และติดตามความคืบหน้าได้แบบเรียลไทม์',
      to: '/user-dashboard',
    },
  ],
  sections: {
    ebooksTitle: 'คู่มือการใช้งาน (E-book)',
    ebooksSubtitle: 'คู่มือแนะนำสำหรับการใช้งานอุปกรณ์และระบบงานภายในองค์กร',
    newsTitle: 'ข่าวสาร IT และเทคโนโลยีล่าสุด',
    newsSubtitle: 'สรุปข่าวสารเทคโนโลยีและระบบสารสนเทศจากแหล่งข่าวชั้นนำของไทย',
  },
  footer: {
    servicesTitle: 'บริการและคู่มือไอที',
    contactTitle: 'ติดต่อฝ่าย IT Support',
    contactOrg: 'ศูนย์ช่วยเหลือด้านเทคโนโลยีสารสนเทศ — TechDesk',
    contactDesc: 'ดูแลระบบคอมพิวเตอร์ โน๊ตบุ้ค เครื่องพิมพ์ เครือข่าย Wi-Fi/VPN และระบบงานภายในทุกสาขา',
    contactHours: 'เวลาทำการ: จันทร์ – ศุกร์ 08:30 – 17:30 น.',
    hotlineLabel: 'สายด่วน IT Helpdesk:',
    hotlinePhone: '02-857-8888',
    copyrightLeft: 'ศูนย์ช่วยเหลือด้านเทคโนโลยีสารสนเทศ',
    copyrightRight: '© TechDesk IT Support Portal',
  },
};

function isSafePath(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed);
}

router.get('/site-content', async (req, res) => {
  try {
    const doc = await SiteContent.findOneAndUpdate(
      { key: 'default' },
      { $setOnInsert: DEFAULT_SITE_CONTENT },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    return res.status(200).json(doc);
  } catch (err) {
    console.error('Error fetching site content:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถโหลดข้อมูลเนื้อหาเว็บไซต์ได้' });
  }
});

router.put('/admin/site-content', authenticate, requireRole('admin'), async (req, res) => {
  const body = req.body || {};
  const existing = await SiteContent.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: DEFAULT_SITE_CONTENT },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (body.tickerItems !== undefined) {
    if (!Array.isArray(body.tickerItems) || body.tickerItems.length > 20) {
      return res.status(400).json({ message: 'tickerItems ต้องเป็นรายการไม่เกิน 20 รายการ' });
    }
    for (const item of body.tickerItems) {
      if (!item || typeof item.label !== 'string' || !item.label.trim() || !isSafePath(item.to || '/')) {
        return res.status(400).json({ message: 'ข้อมูล tickerItems ไม่ถูกต้อง' });
      }
    }
    existing.tickerItems = body.tickerItems.map((item) => ({
      label: item.label.trim(),
      to: (item.to || '/').trim(),
    }));
  }

  if (body.quickServices !== undefined) {
    if (!Array.isArray(body.quickServices) || body.quickServices.length > 6) {
      return res.status(400).json({ message: 'quickServices ต้องเป็นรายการไม่เกิน 6 รายการ' });
    }
    for (const svc of body.quickServices) {
      if (!svc || typeof svc.title !== 'string' || !svc.title.trim() || !isSafePath(svc.to || '/')) {
        return res.status(400).json({ message: 'ข้อมูล quickServices ไม่ถูกต้อง' });
      }
    }
    existing.quickServices = body.quickServices.map((svc) => ({
      title: svc.title.trim(),
      description: typeof svc.description === 'string' ? svc.description.trim() : '',
      to: (svc.to || '/').trim(),
    }));
  }

  for (const group of ['hero', 'sections', 'footer']) {
    if (body[group] && typeof body[group] === 'object') {
      const current = existing[group]?.toObject ? existing[group].toObject() : { ...existing[group] };
      for (const [k, v] of Object.entries(body[group])) {
        if (k in current && typeof v === 'string') {
          current[k] = v.trim();
        }
      }
      existing[group] = current;
    }
  }

  try {
    await existing.save();
    return res.status(200).json({ message: 'บันทึกข้อมูลเนื้อหาเว็บไซต์เรียบร้อยแล้ว', siteContent: existing });
  } catch (err) {
    console.error('Error updating site content:', err.message);
    return res.status(500).json({ message: 'ไม่สามารถบันทึกข้อมูลเนื้อหาเว็บไซต์ได้' });
  }
});

module.exports = router;
module.exports.DEFAULT_SITE_CONTENT = DEFAULT_SITE_CONTENT;
