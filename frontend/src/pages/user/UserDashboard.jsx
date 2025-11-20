import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import Pagination from '../../components/common/Pagination';
import StatusBadge from '../../components/common/StatusBadge';
import TicketAttachment from '../../components/common/TicketAttachment';
import TicketReplies from '../../components/common/TicketReplies';
import { API_BASE } from '../../services/api';

const USER_TICKETS_PAGE_SIZE = 10;

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const ALLOWED_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime';

const STATUS_GROUPS = {
  all: { label: 'ทั้งหมด', matches: () => true },
  waiting: {
    label: 'รอดำเนินการ',
    matches: (s) => s === 'WAIT FOR ASSET' || s === 'PENDING',
  },
  active: {
    label: 'กำลังดำเนินการ',
    matches: (s) => s === 'WORK IN PROGRESS' || s === 'CHECKING',
  },
  done: {
    label: 'เสร็จสิ้น',
    matches: (s) => s === 'COMPLETED',
  },
};

const UserDashboard = () => {
  const [branchCode, setBranchCode] = useState('');
  const [anydeskNumber, setAnydeskNumber] = useState('');
  const [details, setDetails] = useState('');
  const [issueType, setIssueType] = useState('แจ้งปัญหาการใช้งานทั่วไป');
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [userId, setUserId] = useState(null);
  const [userTickets, setUserTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const navigate = useNavigate();

  const fetchUserTickets = useCallback(
    async (uid, token) => {
      setLoadingTickets(true);
      try {
        const response = await axios.get(`${API_BASE}/api/tickets/user/${uid}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        setUserTickets(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('authToken');
          localStorage.removeItem('decodedToken');
          navigate('/login');
          return;
        }
        setMessageType('error');
        setMessage('ไม่สามารถโหลดรายการ Ticket ล่าสุดได้');
      } finally {
        setLoadingTickets(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const decoded = jwtDecode(token);
      if (!decoded?.userId || decoded.role !== 'user') {
        navigate(decoded?.role === 'admin' ? '/admin-dashboard' : '/login');
        return;
      }
      setUserId(decoded.userId);
      fetchUserTickets(decoded.userId, token);
    } catch (err) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('decodedToken');
      navigate('/login');
    }
  }, [navigate, fetchUserTickets]);

  useEffect(() => {
    return () => {
      if (attachmentPreviewUrl) {
        URL.revokeObjectURL(attachmentPreviewUrl);
      }
    };
  }, [attachmentPreviewUrl]);

  useEffect(() => {
    if (!selectedTicket) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedTicket(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedTicket]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setMessageType('error');
      setMessage('ขนาดไฟล์แนบต้องไม่เกิน 25MB');
      e.target.value = '';
      return;
    }

    if (attachmentPreviewUrl) {
      URL.revokeObjectURL(attachmentPreviewUrl);
    }
    setAttachmentFile(file);
    setAttachmentPreviewUrl(URL.createObjectURL(file));
    setMessage('');
  };

  const clearAttachment = () => {
    if (attachmentPreviewUrl) {
      URL.revokeObjectURL(attachmentPreviewUrl);
    }
    setAttachmentFile(null);
    setAttachmentPreviewUrl('');
  };

  const handleRefreshTickets = () => {
    const token = localStorage.getItem('authToken');
    if (!token || !userId) {
      navigate('/login');
      return;
    }
    fetchUserTickets(userId, token);
  };

  const handleTicketUpdated = useCallback((updatedTicket) => {
    if (!updatedTicket?._id) return;
    setUserTickets((prev) =>
      prev.map((item) => (item._id === updatedTicket._id ? updatedTicket : item))
    );
    setSelectedTicket((prev) =>
      prev && prev._id === updatedTicket._id ? updatedTicket : prev
    );
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const token = localStorage.getItem('authToken');
    if (!userId || !token) {
      setMessageType('error');
      setMessage('ไม่พบข้อมูลผู้ใช้ กรุณาเข้าสู่ระบบใหม่');
      navigate('/login');
      return;
    }

    setSubmitting(true);
    setMessage('');
    try {
      let payload;
      if (attachmentFile) {
        const formData = new FormData();
        formData.append('branchCode', branchCode);
        formData.append('anydeskNumber', anydeskNumber);
        formData.append('details', details);
        formData.append('issueType', issueType);
        formData.append('attachment', attachmentFile);
        payload = formData;
      } else {
        payload = {
          branchCode,
          anydeskNumber,
          details,
          issueType,
        };
      }

      const response = await axios.post(`${API_BASE}/api/tickets`, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setMessageType('success');
      setMessage(response.data.message || 'Ticket ได้รับการส่งแล้ว!');
      setBranchCode('');
      setAnydeskNumber('');
      setDetails('');
      setIssueType('แจ้งปัญหาการใช้งานทั่วไป');
      clearAttachment();
      setStatusFilter('all');
      await fetchUserTickets(userId, token);
    } catch (error) {
      if (error.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setMessageType('error');
      setMessage(error.response?.data?.message || 'เกิดข้อผิดพลาดในการส่งข้อมูล');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(
    () => [
      {
        key: 'all',
        label: 'ทั้งหมด',
        count: userTickets.length,
        accent: 'text-navy',
      },
      {
        key: 'waiting',
        label: 'รอดำเนินการ',
        count: userTickets.filter((t) => STATUS_GROUPS.waiting.matches(t.status)).length,
        accent: 'text-[#b45309]',
      },
      {
        key: 'active',
        label: 'กำลังดำเนินการ',
        count: userTickets.filter((t) => STATUS_GROUPS.active.matches(t.status)).length,
        accent: 'text-[#1d4ed8]',
      },
      {
        key: 'done',
        label: 'เสร็จสิ้น',
        count: userTickets.filter((t) => STATUS_GROUPS.done.matches(t.status)).length,
        accent: 'text-[#047857]',
      },
    ],
    [userTickets]
  );

  const filteredTickets = useMemo(() => {
    const group = STATUS_GROUPS[statusFilter] || STATUS_GROUPS.all;
    const q = searchQuery.trim().toLowerCase();
    return userTickets.filter((ticket) => {
      if (!group.matches(ticket.status)) return false;
      if (!q) return true;
      const hay = `${ticket.branchCode || ''} ${ticket.anydeskNumber || ''} ${ticket.details || ''} ${ticket.issueType || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [userTickets, statusFilter, searchQuery]);

  const formatDateTime = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const fieldClass =
    'w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20';

  return (
    <Layout>
      <main className="pb-12">
        {/* Command Banner */}
        <section className="bg-[linear-gradient(120deg,#211c52_0%,#2d266b_65%,#d8006c_145%)] text-white">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-6 px-4 py-9 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-[9999px] border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/95">
                <span className="h-2 w-2 rounded-[9999px] bg-[#34d399]" aria-hidden="true" />
                <span>IT Helpdesk &amp; Ticket Portal</span>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                ระบบแจ้งปัญหา IT (Ticket)
              </h1>
              <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-white/85">
                ส่งเรื่องแจ้งปัญหาการใช้งานหรือเบิกอุปกรณ์ พร้อมติดตามสถานะการแก้ไขจากทีม IT Support
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 lg:col-span-5">
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums">
                  {loadingTickets ? '-' : userTickets.length}
                </div>
                <div className="mt-1 text-xs text-white/80">ทั้งหมด</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums">
                  {loadingTickets
                    ? '-'
                    : (stats.find((s) => s.key === 'waiting')?.count || 0) +
                      (stats.find((s) => s.key === 'active')?.count || 0)}
                </div>
                <div className="mt-1 text-xs text-white/80">กำลังดำเนินการ</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold text-[#ff85b3] tabular-nums">
                  {loadingTickets ? '-' : stats.find((s) => s.key === 'done')?.count || 0}
                </div>
                <div className="mt-1 text-xs text-white/80">เสร็จสิ้น</div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1200px] space-y-6 px-4 sm:px-6">
          {/* Unified Filter Bar */}
          <section className="-mt-5 rounded-xl border border-line bg-surface p-4 shadow-[0_8px_24px_-6px_rgba(15,23,42,0.08)] sm:p-5">
            <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-2">
                {stats.map((stat) => {
                  const active = statusFilter === stat.key;
                  return (
                    <button
                      key={stat.key}
                      type="button"
                      onClick={() => setStatusFilter(stat.key)}
                      className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-navy text-white'
                          : 'border border-line bg-surface text-ink hover:border-navy hover:text-navy'
                      }`}
                    >
                      {stat.label} ({stat.count})
                    </button>
                  );
                })}
              </div>

              <Link
                to="/ebooks"
                className="inline-flex items-center self-start rounded-lg border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white lg:self-auto"
              >
                ตรวจสอบคู่มือ E-book ก่อนแจ้งซ่อม
              </Link>
            </div>
          </section>

        {/* Main Stacked Full-Width Workspace */}
        <div className="space-y-6">
          {/* Create Ticket Form (Full Width) */}
          <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)] sm:p-7">
            <div className="mb-5 border-b border-line pb-3">
              <h2 className="text-base font-bold text-navy">สร้าง Ticket แจ้งปัญหาใหม่</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                ระบุรหัสสาขา ประเภทปัญหา และรายละเอียดอาการให้ชัดเจนเพื่อให้ทีม IT ตรวจสอบได้รวดเร็ว
              </p>
            </div>

            {message && (
              <div
                role={messageType === 'error' ? 'alert' : 'status'}
                className={`mb-5 flex items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
                  messageType === 'error'
                    ? 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]'
                    : 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46]'
                }`}
              >
                <span>{message}</span>
                <button
                  type="button"
                  onClick={() => setMessage('')}
                  aria-label="ปิดข้อความแจ้งเตือน"
                  className="cursor-pointer text-xs font-semibold underline"
                >
                  ปิด
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label htmlFor="branchCode" className="mb-1.5 block text-xs font-semibold text-ink">
                    รหัสสาขา *
                  </label>
                  <input
                    id="branchCode"
                    type="text"
                    value={branchCode}
                    onChange={(e) => setBranchCode(e.target.value)}
                    required
                    maxLength={100}
                    placeholder="เช่น BKK-01"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor="issueType" className="mb-1.5 block text-xs font-semibold text-ink">
                    ประเภทปัญหา *
                  </label>
                  <select
                    id="issueType"
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value)}
                    required
                    className={fieldClass}
                  >
                    <option value="แจ้งปัญหาการใช้งานทั่วไป">แจ้งปัญหาการใช้งานทั่วไป</option>
                    <option value="เบิก/เปลี่ยนอุปกรณ์">เบิก/เปลี่ยนอุปกรณ์</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="anydeskNumber" className="mb-1.5 block text-xs font-semibold text-ink">
                    หมายเลข AnyDesk (ไม่บังคับ)
                  </label>
                  <input
                    id="anydeskNumber"
                    type="text"
                    value={anydeskNumber}
                    onChange={(e) => setAnydeskNumber(e.target.value)}
                    maxLength={100}
                    placeholder="เช่น 123 456 789"
                    className={fieldClass}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="details" className="block text-xs font-semibold text-ink">
                    รายละเอียดปัญหา *
                  </label>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {details.length} / 2000
                  </span>
                </div>
                <textarea
                  id="details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  required
                  maxLength={2000}
                  rows={6}
                  placeholder="อธิบายอาการที่พบ ข้อความ Error หรืออุปกรณ์ที่ต้องการแจ้งอย่างละเอียด..."
                  className={`${fieldClass} min-h-[168px] resize-y py-3 leading-relaxed`}
                />
              </div>

              <div>
                <label htmlFor="ticketAttachment" className="mb-1.5 block text-xs font-semibold text-ink">
                  แนบรูปภาพหรือวิดีโอประกอบ (ไม่บังคับ)
                </label>
                <div className="flex flex-col gap-3 rounded-lg border border-dashed border-line bg-canvas/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="ticketAttachment"
                      className="inline-flex cursor-pointer items-center rounded-lg border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
                    >
                      เลือกไฟล์รูปภาพ / วิดีโอ
                    </label>
                    <input
                      id="ticketAttachment"
                      type="file"
                      accept={ALLOWED_ACCEPT}
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                    <span className="text-xs text-ink-muted">
                      รองรับ JPG, PNG, WEBP, GIF, MP4, WEBM, MOV (ไม่เกิน 25MB)
                    </span>
                  </div>

                  {attachmentFile && attachmentPreviewUrl && (
                    <div className="rounded-lg border border-line bg-surface p-3">
                      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-navy">
                          {attachmentFile.name} ({(attachmentFile.size / (1024 * 1024)).toFixed(2)} MB)
                        </span>
                        <button
                          type="button"
                          onClick={clearAttachment}
                          className="cursor-pointer font-semibold text-[#be123c] hover:underline"
                        >
                          ลบไฟล์
                        </button>
                      </div>
                      {attachmentFile.type.startsWith('video/') ? (
                        <video
                          src={attachmentPreviewUrl}
                          controls
                          className="max-h-56 w-full max-w-md rounded-lg border border-line bg-black"
                        />
                      ) : (
                        <img
                          src={attachmentPreviewUrl}
                          alt="ตัวอย่างไฟล์แนบ"
                          className="max-h-56 w-auto max-w-full rounded-lg border border-line object-contain"
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full cursor-pointer rounded-lg bg-brand px-8 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {submitting ? 'กำลังส่ง Ticket...' : 'ส่ง Ticket'}
                </button>
              </div>
            </form>
          </section>

          {/* Ticket History (Full Width) */}
          <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            <div className="flex flex-col justify-between gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-navy">ประวัติการส่ง Ticket</h2>
                <span className="rounded-[9999px] bg-navy-soft px-2.5 py-0.5 text-xs font-semibold text-navy tabular-nums">
                  {filteredTickets.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหารหัสสาขา หรืออาการ..."
                  aria-label="ค้นหาประวัติ Ticket"
                  className="w-full rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs text-ink outline-none focus:border-brand focus:bg-surface sm:w-52"
                />
                <button
                  type="button"
                  onClick={handleRefreshTickets}
                  disabled={loadingTickets}
                  className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-navy hover:bg-navy-soft disabled:opacity-50"
                >
                  {loadingTickets ? 'กำลังโหลด...' : 'รีเฟรชสถานะ'}
                </button>
              </div>
            </div>

            {loadingTickets && userTickets.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-ink-muted">
                กำลังโหลดประวัติการส่ง Ticket...
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-semibold text-ink">
                  {userTickets.length === 0
                    ? 'ยังไม่มีรายการที่ส่ง'
                    : 'ไม่พบ Ticket ที่ตรงกับตัวกรอง'}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {userTickets.length === 0
                    ? 'กรอกแบบฟอร์มด้านบนเพื่อส่ง Ticket แรกของคุณ'
                    : 'ลองเปลี่ยนตัวกรองสถานะหรือล้างคำค้นหา'}
                </p>
                {(statusFilter !== 'all' || searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('all');
                      setSearchQuery('');
                    }}
                    className="mt-3 cursor-pointer rounded-lg border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-navy hover:border-brand hover:text-brand"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="divide-y divide-line">
                {filteredTickets
                  .slice(
                    (Math.min(
                      currentPage,
                      Math.max(1, Math.ceil(filteredTickets.length / USER_TICKETS_PAGE_SIZE))
                    ) -
                      1) *
                      USER_TICKETS_PAGE_SIZE,
                    Math.min(
                      currentPage,
                      Math.max(1, Math.ceil(filteredTickets.length / USER_TICKETS_PAGE_SIZE))
                    ) * USER_TICKETS_PAGE_SIZE
                  )
                  .map((ticket) => (
                  <article
                    key={ticket._id}
                    className="p-5 transition-colors hover:bg-canvas/50"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={ticket.status} />
                        <span className="rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-semibold text-navy">
                          {ticket.branchCode || 'N/A'}
                        </span>
                        <span className="text-xs font-medium text-brand">
                          {ticket.issueType}
                        </span>
                        {ticket.attachment && (
                          <span className="rounded-md bg-navy-soft px-2 py-0.5 text-[11px] font-semibold text-navy">
                            {ticket.attachmentType === 'video' ? 'แนบวิดีโอ' : 'แนบรูปภาพ'}
                          </span>
                        )}
                        {Array.isArray(ticket.replies) && ticket.replies.length > 0 && (
                          <span className="rounded-[9999px] bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand tabular-nums">
                            ตอบกลับ {ticket.replies.length} ข้อความ
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {formatDateTime(ticket.createdAt)}
                      </span>
                    </div>

                    <p className="mt-2.5 line-clamp-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                      {ticket.details}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        {ticket.anydeskNumber && (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-canvas px-2.5 py-1 text-xs text-ink-muted">
                            <span className="font-semibold text-navy">AnyDesk:</span>
                            <span className="font-mono">{ticket.anydeskNumber}</span>
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTicket(ticket)}
                        className="cursor-pointer rounded-lg border border-navy bg-surface px-3.5 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
                      >
                        ดูรายละเอียดเพิ่มเติม
                      </button>
                    </div>
                  </article>
                ))}
              </div>
                <div className="px-5 pb-5">
                  <Pagination
                    currentPage={currentPage}
                    totalItems={filteredTickets.length}
                    pageSize={USER_TICKETS_PAGE_SIZE}
                    onPageChange={setCurrentPage}
                    label="เปลี่ยนหน้าประวัติ Ticket"
                  />
                </div>
              </>
            )}
          </section>
        </div>

        {/* Ticket Detail Modal */}
        {selectedTicket && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ticket-detail-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setSelectedTicket(null)}
          >
            <div
              className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-surface p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status={selectedTicket.status} />
                    <span className="rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-semibold text-navy">
                      {selectedTicket.branchCode || 'N/A'}
                    </span>
                  </div>
                  <h2 id="ticket-detail-title" className="text-lg font-bold text-navy">
                    {selectedTicket.issueType}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                    ส่งเมื่อ {formatDateTime(selectedTicket.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  aria-label="ปิดหน้ารายละเอียด Ticket"
                  className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas"
                >
                  ปิด
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg bg-canvas p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="block text-ink-muted">รหัสสาขา</span>
                  <span className="mt-0.5 block font-semibold text-navy">
                    {selectedTicket.branchCode || '-'}
                  </span>
                </div>
                <div>
                  <span className="block text-ink-muted">หมายเลข AnyDesk</span>
                  <span className="mt-0.5 block font-mono font-semibold text-ink">
                    {selectedTicket.anydeskNumber || 'ไม่ได้ระบุ'}
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="text-xs font-semibold text-ink-muted">รายละเอียดปัญหา</h3>
                <p className="mt-1.5 whitespace-pre-wrap rounded-lg border border-line bg-surface p-4 text-sm leading-relaxed text-ink">
                  {selectedTicket.details}
                </p>
              </div>

              {selectedTicket.attachment && (
                <div className="mt-4">
                  <h3 className="text-xs font-semibold text-ink-muted">
                    {selectedTicket.attachmentType === 'video' ? 'วิดีโอแนบ' : 'รูปภาพแนบ'}
                  </h3>
                  <TicketAttachment
                    attachment={selectedTicket.attachment}
                    attachmentType={selectedTicket.attachmentType}
                    maxHeightClass="max-h-96"
                  />
                </div>
              )}

              <TicketReplies
                ticket={selectedTicket}
                currentRole="user"
                onTicketUpdated={handleTicketUpdated}
              />

              <div className="mt-6 flex justify-end border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="cursor-pointer rounded-lg bg-navy px-5 py-2 text-xs font-semibold text-white hover:bg-navy-hover"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        )}
        </div>
      </main>
    </Layout>
  );
};

export default UserDashboard;
