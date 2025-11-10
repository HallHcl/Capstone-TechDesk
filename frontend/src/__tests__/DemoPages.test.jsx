import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import Home from '../pages/public/Home';
import UserDashboard from '../pages/user/UserDashboard';
import AdminDashboard from '../pages/admin/AdminDashboard';
import AdminTicketDetail from '../pages/admin/AdminTicketDetail';
import AdminReports from '../pages/admin/AdminReports';
import AdminEbooks from '../pages/admin/AdminEbooks';
import AdminUsers from '../pages/admin/AdminUsers';
import AdminAnnouncements from '../pages/admin/AdminAnnouncements';
import News from '../pages/public/News';

const mockNavigate = jest.fn();

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
}));

jest.mock(
  'react-router-dom',
  () => ({
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: 't100' }),
    Link: ({ to, className, children }) => (
      <a href={to} className={className}>
        {children}
      </a>
    ),
  }),
  { virtual: true }
);

function makeFakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.sig`;
}

function setFieldValue(element, value) {
  const proto =
    element.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : element.tagName === 'SELECT'
      ? window.HTMLSelectElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Tailwind migrated demo pages', () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    mockNavigate.mockReset();
    axios.get.mockReset();
    axios.post.mockReset();
    axios.put.mockReset();
    axios.delete.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  test('Home loads up to 3 E-books and latest IT news without search/filter controls', async () => {
    const sampleBooks = [
      { _id: 'eb1', title: 'คู่มือเล่ม 1', description: 'รายละเอียด 1', category: 'Notebook', pageCount: 5, isPublished: true },
      { _id: 'eb2', title: 'คู่มือเล่ม 2', description: 'รายละเอียด 2', category: 'Printer', pageCount: 4, isPublished: true },
      { _id: 'eb3', title: 'คู่มือเล่ม 3', description: 'รายละเอียด 3', category: 'Network', pageCount: 3, isPublished: true },
      { _id: 'eb4', title: 'คู่มือเล่ม 4', description: 'รายละเอียด 4', category: 'Security', pageCount: 2, isPublished: true },
    ];
    axios.get.mockImplementation((url) => {
      if (url.includes('/api/news')) {
        return Promise.resolve({
          data: {
            sources: ['Blognone'],
            articles: [
              {
                id: 'hn1',
                title: 'ข่าวอัปเดตความปลอดภัย IT ประจำสัปดาห์',
                description: 'สรุปแพตช์สำคัญ',
                url: 'https://www.blognone.com/node/999',
                imageUrl: '',
                source: 'Blognone',
                publishedAt: new Date().toISOString(),
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: sampleBooks });
    });

    await act(async () => {
      root.render(<Home />);
    });

    const mainContent = container.querySelector('main').textContent;
    expect(container.textContent).toContain('TechDesk');
    expect(container.querySelector('input[placeholder="ค้นหา..."]')).toBeNull();
    expect(mainContent).toContain('คู่มือเล่ม 1');
    expect(mainContent).toContain('คู่มือเล่ม 2');
    expect(mainContent).toContain('คู่มือเล่ม 3');
    expect(mainContent).not.toContain('คู่มือเล่ม 4');
    expect(mainContent).toContain('ข่าวอัปเดตความปลอดภัย IT ประจำสัปดาห์');
  });

  test('AdminEbooks lists books and creates a new E-book via POST API', async () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100002, username: 'demo_admin', role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    axios.get.mockResolvedValueOnce({
      data: [
        {
          _id: 'eb1',
          title: 'คู่มือ VPN',
          description: 'เชื่อมต่อ VPN',
          category: 'Network',
          pageCount: 2,
          isPublished: true,
          updatedAt: new Date().toISOString(),
        },
      ],
    });

    await act(async () => {
      root.render(<AdminEbooks />);
    });

    expect(container.textContent).toContain('คู่มือ VPN');

    const createBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('สร้าง E-book ใหม่')
    );
    act(() => {
      createBtn.click();
    });

    axios.post.mockResolvedValueOnce({
      data: { message: 'สร้าง E-book เรียบร้อยแล้ว', ebook: { _id: 'eb2' } },
    });
    axios.get.mockResolvedValueOnce({
      data: [
        {
          _id: 'eb2',
          title: 'คู่มือใหม่',
          description: 'รายละเอียด',
          category: 'Notebook',
          pageCount: 1,
          isPublished: true,
          updatedAt: new Date().toISOString(),
        },
      ],
    });

    act(() => {
      setFieldValue(container.querySelector('#ebook-title'), 'คู่มือใหม่');
      setFieldValue(container.querySelector('#ebook-category'), 'Notebook');
      setFieldValue(container.querySelector('#page-title-0'), 'หน้าที่ 1');
      setFieldValue(container.querySelector('#page-content-0'), 'รายละเอียดหน้าแรก');
    });

    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(axios.post).toHaveBeenCalledWith(
      'http://127.0.0.1:5000/api/admin/ebooks',
      expect.objectContaining({
        title: 'คู่มือใหม่',
        category: 'Notebook',
        pages: [expect.objectContaining({ title: 'หน้าที่ 1', content: 'รายละเอียดหน้าแรก' })],
      }),
      expect.objectContaining({ headers: expect.any(Object) })
    );
    expect(container.textContent).toContain('คู่มือใหม่');
  });

  test('UserDashboard loads tickets, supports image/video file input, and submits ticket', async () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100001, username: 'demo_user', role: 'user', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    let ticketFetchCount = 0;
    axios.get.mockImplementation((url) => {
      if (url.includes('/api/ebooks') || url.includes('/api/announcements')) {
        return Promise.resolve({ data: [] });
      }
      ticketFetchCount += 1;
      if (ticketFetchCount === 1) {
        return Promise.resolve({
          data: [
            {
              _id: 't1',
              branchCode: 'BKK-01',
              details: 'ทดสอบโหลดรายการ',
              status: 'WAIT FOR ASSET',
              issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
              createdAt: new Date().toISOString(),
            },
          ],
        });
      }
      return Promise.resolve({
        data: [
          {
            _id: 't2',
            branchCode: 'BKK-02',
            details: 'ส่งงานใหม่',
            status: 'WORK IN PROGRESS',
            issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
            createdAt: new Date().toISOString(),
          },
        ],
      });
    });

    await act(async () => {
      root.render(<UserDashboard />);
    });

    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).not.toBeNull();
    expect(fileInput.getAttribute('accept')).toContain('video/mp4');
    expect(container.textContent).toContain('WAIT FOR ASSET');

    axios.post.mockResolvedValueOnce({
      data: { message: 'Ticket ได้รับการส่งแล้ว!', ticket: { _id: 't2' } },
    });

    act(() => {
      setFieldValue(container.querySelector('#branchCode'), 'BKK-02');
      setFieldValue(container.querySelector('#details'), 'ส่งงานใหม่');
    });

    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Ticket ได้รับการส่งแล้ว!');
    expect(container.textContent).toContain('WORK IN PROGRESS');
  });

  test('AdminDashboard lists branch link & topic only, and updates status via PUT API', async () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100002, username: 'demo_admin', role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    const initialTicket = {
      _id: 't100',
      branchCode: 'BKK-99',
      anydeskNumber: '111222333',
      details: 'ปริ้นเตอร์ติดขัด',
      status: 'WAIT FOR ASSET',
      issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
      reporterUsername: 'demo_user',
      replies: [],
      createdAt: new Date().toISOString(),
    };

    axios.get.mockImplementation((url) => {
      if (url.includes('/api/admin/users')) {
        return Promise.resolve({
          data: [{ id: 100002, username: 'demo_admin', role: 'admin', isActive: true }],
        });
      }
      return Promise.resolve({ data: [initialTicket] });
    });

    await act(async () => {
      root.render(<AdminDashboard />);
    });

    const branchLink = container.querySelector('a[href="/admin/tickets/t100"]');
    expect(branchLink).not.toBeNull();
    expect(branchLink.textContent).toBe('BKK-99');
    expect(container.textContent).toContain('แจ้งปัญหาการใช้งานทั่วไป');
    expect(container.textContent).not.toContain('ปริ้นเตอร์ติดขัด');

    const completedTicket = { ...initialTicket, status: 'COMPLETED' };
    axios.put.mockResolvedValueOnce({ data: { message: 'Status updated', ticket: completedTicket } });

    const selectEl = container.querySelector('select[aria-label*="เปลี่ยนสถานะ"]');
    await act(async () => {
      setFieldValue(selectEl, 'COMPLETED');
    });

    expect(axios.put).toHaveBeenCalledWith(
      'http://127.0.0.1:5000/api/tickets/t100/status',
      { status: 'COMPLETED' },
      expect.objectContaining({ headers: expect.any(Object) })
    );
    expect(container.querySelector('select[aria-label*="เปลี่ยนสถานะ"]').value).toBe('COMPLETED');
  });

  test('AdminTicketDetail loads full description and posts admin reply', async () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100002, username: 'demo_admin', role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    const ticket = {
      _id: 't100',
      branchCode: 'BKK-99',
      anydeskNumber: '111222333',
      details: 'ปริ้นเตอร์ติดขัด มีไฟกระพริบ',
      status: 'WAIT FOR ASSET',
      issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
      reporterUsername: 'demo_user',
      replies: [],
      createdAt: new Date().toISOString(),
    };

    axios.get.mockImplementation((url) => {
      if (url.includes('/api/admin/users')) {
        return Promise.resolve({
          data: [{ id: 100002, username: 'demo_admin', role: 'admin', isActive: true }],
        });
      }
      return Promise.resolve({ data: ticket });
    });

    await act(async () => {
      root.render(<AdminTicketDetail />);
    });

    expect(container.textContent).toContain('ปริ้นเตอร์ติดขัด มีไฟกระพริบ');
    expect(container.textContent).toContain('demo_user');

    const repliedTicket = {
      ...ticket,
      replies: [
        {
          _id: 'r1',
          senderId: 100002,
          senderUsername: 'demo_admin',
          senderRole: 'admin',
          message: 'แก้ไขไดรเวอร์เรียบร้อยแล้วครับ',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    axios.post.mockResolvedValueOnce({
      data: { message: 'ส่งข้อความตอบกลับเรียบร้อยแล้ว', ticket: repliedTicket },
    });

    const replyTextarea = container.querySelector('#ticket-reply-input-t100');
    act(() => {
      setFieldValue(replyTextarea, 'แก้ไขไดรเวอร์เรียบร้อยแล้วครับ');
    });

    await act(async () => {
      replyTextarea.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(axios.post).toHaveBeenCalledWith(
      'http://127.0.0.1:5000/api/tickets/t100/replies',
      { message: 'แก้ไขไดรเวอร์เรียบร้อยแล้วครับ' },
      expect.objectContaining({ headers: expect.any(Object) })
    );
    expect(container.textContent).toContain('แก้ไขไดรเวอร์เรียบร้อยแล้วครับ');
  });

  test('UserDashboard opens ticket detail modal and posts a user reply', async () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100001, username: 'demo_user', role: 'user', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    const sampleTicket = {
      _id: 't200',
      branchCode: 'CNX-05',
      details: 'เชื่อมต่อ VPN ไม่ได้',
      status: 'WORK IN PROGRESS',
      issueType: 'แจ้งปัญหาการใช้งานทั่วไป',
      replies: [
        {
          _id: 'r10',
          senderId: 100002,
          senderUsername: 'demo_admin',
          senderRole: 'admin',
          message: 'รบกวนส่งเลข AnyDesk เพิ่มเติมครับ',
          createdAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };

    axios.get.mockImplementation((url) => {
      if (url.includes('/api/ebooks') || url.includes('/api/announcements')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [sampleTicket] });
    });

    await act(async () => {
      root.render(<UserDashboard />);
    });

    expect(container.textContent).toContain('ตอบกลับ 1 ข้อความ');

    const detailBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('ดูรายละเอียดเพิ่มเติม')
    );
    act(() => {
      detailBtn.click();
    });

    expect(container.textContent).toContain('รบกวนส่งเลข AnyDesk เพิ่มเติมครับ');

    const updatedTicket = {
      ...sampleTicket,
      replies: [
        ...sampleTicket.replies,
        {
          _id: 'r11',
          senderId: 100001,
          senderUsername: 'demo_user',
          senderRole: 'user',
          message: 'เลข AnyDesk คือ 555 666 777 ครับ',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    axios.post.mockResolvedValueOnce({
      data: { message: 'ส่งข้อความตอบกลับเรียบร้อยแล้ว', ticket: updatedTicket },
    });

    const replyTextarea = container.querySelector('#ticket-reply-input-t200');
    act(() => {
      setFieldValue(replyTextarea, 'เลข AnyDesk คือ 555 666 777 ครับ');
    });

    await act(async () => {
      replyTextarea.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(axios.post).toHaveBeenCalledWith(
      'http://127.0.0.1:5000/api/tickets/t200/replies',
      { message: 'เลข AnyDesk คือ 555 666 777 ครับ' },
      expect.objectContaining({ headers: expect.any(Object) })
    );
    expect(container.textContent).toContain('เลข AnyDesk คือ 555 666 777 ครับ');
  });

  test('News loads IT articles from /api/news and filters by source', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/api/news')) {
        return Promise.resolve({
          data: {
            sources: ['Blognone', 'DroidSans'],
            cachedAt: new Date().toISOString(),
            articles: [
              {
                id: 'n1',
                title: 'อัปเดตความปลอดภัย Windows 11',
                description: 'แพตช์ความปลอดภัยประจำเดือน',
                url: 'https://www.blognone.com/node/1',
                imageUrl: '',
                source: 'Blognone',
                publishedAt: new Date().toISOString(),
              },
              {
                id: 'n2',
                title: 'รีวิวเราเตอร์ Wi-Fi 7',
                description: 'ทดสอบความเร็วเครือข่าย',
                url: 'https://droidsans.com/post/2',
                imageUrl: '',
                source: 'DroidSans',
                publishedAt: new Date().toISOString(),
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    await act(async () => {
      root.render(<News />);
    });

    const mainText = container.querySelector('main').textContent;
    expect(mainText).toContain('อัปเดตความปลอดภัย Windows 11');
    expect(mainText).toContain('รีวิวเราเตอร์ Wi-Fi 7');

    const blognoneBtn = Array.from(container.querySelectorAll('main button')).find(
      (b) => b.textContent === 'Blognone'
    );
    act(() => {
      blognoneBtn.click();
    });

    const filteredText = container.querySelector('main').textContent;
    expect(filteredText).toContain('อัปเดตความปลอดภัย Windows 11');
    expect(filteredText).not.toContain('รีวิวเราเตอร์ Wi-Fi 7');
  });

  test('AdminUsers lists users and creates a new user account via POST API', async () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100002, username: 'demo_admin', role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    axios.get.mockResolvedValueOnce({
      data: [
        { id: 100001, username: 'demo_user', role: 'user', isActive: true },
        { id: 100002, username: 'demo_admin', role: 'admin', isActive: true },
      ],
    });

    await act(async () => {
      root.render(<AdminUsers />);
    });

    expect(container.textContent).toContain('demo_user');
    expect(container.textContent).toContain('บัญชีของคุณ');

    axios.post.mockResolvedValueOnce({
      data: {
        message: 'สร้างบัญชีผู้ใช้งานเรียบร้อยแล้ว',
        user: { id: 100003, username: 'staff_01', role: 'user', isActive: true },
      },
    });
    axios.get.mockResolvedValueOnce({
      data: [
        { id: 100001, username: 'demo_user', role: 'user', isActive: true },
        { id: 100002, username: 'demo_admin', role: 'admin', isActive: true },
        { id: 100003, username: 'staff_01', role: 'user', isActive: true },
      ],
    });

    act(() => {
      setFieldValue(container.querySelector('#new-user-username'), 'staff_01');
      setFieldValue(container.querySelector('#new-user-password'), 'Secret123');
    });

    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(axios.post).toHaveBeenCalledWith(
      'http://127.0.0.1:5000/api/admin/users',
      { username: 'staff_01', password: 'Secret123', role: 'user' },
      expect.objectContaining({ headers: expect.any(Object) })
    );
    expect(container.textContent).toContain('staff_01');
  });

  test('AdminAnnouncements creates and lists system announcements', async () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100002, username: 'demo_admin', role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    axios.get.mockResolvedValueOnce({ data: [] });

    await act(async () => {
      root.render(<AdminAnnouncements />);
    });

    expect(container.textContent).toContain('ยังไม่มีประกาศในระบบ');

    axios.post.mockResolvedValueOnce({
      data: {
        message: 'สร้างประกาศเรียบร้อยแล้ว',
        announcement: {
          _id: 'a1',
          message: 'แจ้งปิดปรับปรุงระบบคืนวันศุกร์',
          link: '/news',
          level: 'warning',
          isActive: true,
        },
      },
    });
    axios.get.mockResolvedValueOnce({
      data: [
        {
          _id: 'a1',
          message: 'แจ้งปิดปรับปรุงระบบคืนวันศุกร์',
          link: '/news',
          level: 'warning',
          isActive: true,
        },
      ],
    });

    act(() => {
      setFieldValue(container.querySelector('#announcement-message'), 'แจ้งปิดปรับปรุงระบบคืนวันศุกร์');
      setFieldValue(container.querySelector('#announcement-level'), 'warning');
      setFieldValue(container.querySelector('#announcement-link'), '/news');
    });

    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(axios.post).toHaveBeenCalledWith(
      'http://127.0.0.1:5000/api/admin/announcements',
      {
        message: 'แจ้งปิดปรับปรุงระบบคืนวันศุกร์',
        link: '/news',
        level: 'warning',
        isActive: true,
      },
      expect.objectContaining({ headers: expect.any(Object) })
    );
    expect(container.textContent).toContain('แจ้งปิดปรับปรุงระบบคืนวันศุกร์');
  });

  test('AdminReports renders executive KPIs, SVG graphs, and admin workload', async () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100002, username: 'demo_admin', role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    axios.get.mockResolvedValueOnce({
      data: {
        total: 10,
        openCount: 6,
        overdueCount: 2,
        completedCount: 4,
        unassignedCount: 1,
        avgResolutionHours: 18.5,
        byStatus: [
          { status: 'WORK IN PROGRESS', count: 6 },
          { status: 'COMPLETED', count: 4 },
        ],
        byIssueType: [{ label: 'แจ้งปัญหาการใช้งานทั่วไป', count: 10 }],
        byPriority: [{ priority: 'HIGH', count: 4 }],
        topBranches: [{ branchCode: 'BKK-01', count: 5 }],
        byAssignee: [{ adminId: 100002, username: 'demo_admin', total: 9, open: 5, completed: 4 }],
        dailyTrend: [
          { date: '2026-12-22', created: 3, completed: 1 },
          { date: '2026-12-23', created: 2, completed: 2 },
        ],
      },
    });

    await act(async () => {
      root.render(<AdminReports />);
    });

    expect(container.textContent).toContain('รายงานและสถิติระบบ Ticket');
    expect(container.textContent).toContain('18.5 ชม.');
    expect(container.textContent).toContain('BKK-01');
    expect(container.textContent).toContain('demo_admin');
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2);
  });
});
