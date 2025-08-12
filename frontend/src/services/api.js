import axios from 'axios';

export const API_BASE = process.env.REACT_APP_API_URL || 'http://127.0.0.1:5000';

export const DEFAULT_SITE_CONTENT = {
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

let siteContentPromise = null;

export function fetchSiteContent() {
  if (!siteContentPromise) {
    siteContentPromise = axios
      .get(`${API_BASE}/api/site-content`)
      .then((res) => (res.data && typeof res.data === 'object' ? { ...DEFAULT_SITE_CONTENT, ...res.data } : DEFAULT_SITE_CONTENT))
      .catch(() => {
        siteContentPromise = null;
        return DEFAULT_SITE_CONTENT;
      });
  }
  return siteContentPromise;
}
