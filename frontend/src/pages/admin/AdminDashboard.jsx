import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';
import { Link, useNavigate } from 'react-router-dom';
import NavAdmin from '../../components/layout/NavbarAdmin';
import Pagination from '../../components/common/Pagination';
import { API_BASE } from '../../services/api';

const PAGE_SIZE = 15;

const STATUS_OPTIONS = [
  'WAIT FOR ASSET',
  'PENDING',
  'WORK IN PROGRESS',
  'CHECKING',
  'COMPLETED',
  'CANCELLED',
];

const ISSUE_TYPES = [
  { value: '', label: 'ทั้งหมด' },
  { value: 'แจ้งปัญหาการใช้งานทั่วไป', label: 'แจ้งปัญหาการใช้งานทั่วไป' },
  { value: 'เบิก/เปลี่ยนอุปกรณ์', label: 'เบิก/เปลี่ยนอุปกรณ์' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'ใหม่สุด' },
  { value: 'oldest', label: 'เก่าสุด' },
  { value: 'sla', label: 'ค้างนานสุด' },
];

const CLOSED_STATUSES = new Set(['COMPLETED', 'CANCELLED']);

function getTicketAgeDays(createdAt) {
  if (!createdAt) return 0;
  const time = new Date(createdAt).getTime();
  if (Number.isNaN(time)) return 0;
  return Math.max(0, Math.floor((Date.now() - time) / (1000 * 60 * 60 * 24)));
}

function isOverdueTicket(ticket) {
  if (!ticket || CLOSED_STATUSES.has(ticket.status)) return false;
  return getTicketAgeDays(ticket.createdAt) > 3;
}

function isAwaitingAdminReply(ticket) {
  if (!ticket || CLOSED_STATUSES.has(ticket.status)) return false;
  const replies = Array.isArray(ticket.replies) ? ticket.replies : [];
  return replies.length > 0 && replies[replies.length - 1].senderRole === 'user';
}

function getSlaBadge(ticket) {
  if (CLOSED_STATUSES.has(ticket.status)) return null;
  const days = getTicketAgeDays(ticket.createdAt);
  if (days >= 7) {
    return {
      label: `ค้าง ${days} วัน (เร่งด่วน)`,
      className: 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]',
    };
  }
  if (days > 3) {
    return {
      label: `ค้าง ${days} วัน (เกิน SLA)`,
      className: 'border-[#fde68a] bg-[#fef3c7] text-[#92400e]',
    };
  }
  return null;
}

function formatDateTime(iso) {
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
}

const AdminDashboard = () => {
  const [tickets, setTickets] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [currentAdminId, setCurrentAdminId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedIssueType, setSelectedIssueType] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const navigate = useNavigate();

  const fetchDashboardData = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };
    setLoading(true);
    try {
      const ticketsRes = await axios.get(`${API_BASE}/api/tickets`, { headers });
      const list = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];
      setTickets(list);
      setError(null);

      try {
        const usersRes = await axios.get(`${API_BASE}/api/admin/users`, { headers });
        if (Array.isArray(usersRes.data)) {
          setAdminUsers(
            usersRes.data.filter((u) => u.role === 'admin' && u.isActive !== false)
          );
        }
      } catch {
        // Keep ticket list usable if admin user list fails
      }
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'ไม่สามารถโหลดรายการ Ticket ได้');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const decoded = jwtDecode(token);
      localStorage.setItem('decodedToken', JSON.stringify(decoded));

      if (decoded.role === 'admin') {
        setIsAuthorized(true);
        setCurrentAdminId(decoded.userId || null);
        fetchDashboardData();
      } else {
        setLoading(false);
        setError('ไม่มีสิทธิ์เข้าถึง: ต้องเป็นผู้ดูแลระบบ (Admin) เท่านั้น');
      }
    } catch (err) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('decodedToken');
      navigate('/login');
    }
  }, [fetchDashboardData, navigate]);

  const handleTicketUpdated = useCallback((updatedTicket) => {
    if (!updatedTicket?._id) return;
    setTickets((prev) =>
      prev.map((item) => (item._id === updatedTicket._id ? updatedTicket : item))
    );
  }, []);

  const updateTicketStatus = async (ticketId, newStatus) => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setUpdatingId(ticketId);
    setError(null);
    try {
      const response = await axios.put(
        `${API_BASE}/api/tickets/${ticketId}/status`,
        { status: newStatus },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (response.data?.ticket) {
        handleTicketUpdated(response.data.ticket);
      } else {
        await fetchDashboardData();
      }
      setNotice(`อัปเดตสถานะเป็น ${newStatus} เรียบร้อยแล้ว`);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'ไม่สามารถอัปเดตสถานะ Ticket ได้');
    } finally {
      setUpdatingId(null);
    }
  };

  const updateTicketMeta = async (ticketId, payload, successMsg) => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setUpdatingId(ticketId);
    setError(null);
    try {
      const response = await axios.put(`${API_BASE}/api/tickets/${ticketId}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data?.ticket) {
        handleTicketUpdated(response.data.ticket);
      }
      setNotice(successMsg || 'อัปเดตข้อมูล Ticket เรียบร้อยแล้ว');
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'ไม่สามารถอัปเดตข้อมูล Ticket ได้');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportCsv = async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setExporting(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (STATUS_OPTIONS.includes(selectedStatus)) params.set('status', selectedStatus);
      if (selectedIssueType) params.set('issueType', selectedIssueType);
      const queryStr = params.toString() ? `?${params.toString()}` : '';

      const response = await axios.get(`${API_BASE}/api/tickets/export${queryStr}`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `techdesk-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError('ไม่สามารถส่งออกไฟล์ CSV ได้');
    } finally {
      setExporting(false);
    }
  };

  const ticketStats = useMemo(
    () => [
      { key: '', label: 'ทั้งหมด', count: tickets.length, accent: 'text-navy' },
      {
        key: 'AWAITING_REPLY',
        label: 'รอ Admin ตอบ',
        count: tickets.filter(isAwaitingAdminReply).length,
        accent: 'text-brand',
      },
      {
        key: 'OVERDUE',
        label: 'เกิน SLA (>3 วัน)',
        count: tickets.filter(isOverdueTicket).length,
        accent: 'text-[#be123c]',
      },
      {
        key: 'WAIT FOR ASSET',
        label: 'Wait for Asset',
        count: tickets.filter((t) => t.status === 'WAIT FOR ASSET').length,
        accent: 'text-[#b45309]',
      },
      {
        key: 'PENDING',
        label: 'Pending',
        count: tickets.filter((t) => t.status === 'PENDING').length,
        accent: 'text-[#c2410c]',
      },
      {
        key: 'WORK IN PROGRESS',
        label: 'In Progress',
        count: tickets.filter((t) => t.status === 'WORK IN PROGRESS').length,
        accent: 'text-[#1d4ed8]',
      },
      {
        key: 'CHECKING',
        label: 'Checking',
        count: tickets.filter((t) => t.status === 'CHECKING').length,
        accent: 'text-[#6d28d9]',
      },
      {
        key: 'COMPLETED',
        label: 'Completed',
        count: tickets.filter((t) => t.status === 'COMPLETED').length,
        accent: 'text-[#047857]',
      },
    ],
    [tickets]
  );

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tickets.filter((ticket) => {
      const matchesStatus =
        selectedStatus === 'OVERDUE'
          ? isOverdueTicket(ticket)
          : selectedStatus === 'AWAITING_REPLY'
          ? isAwaitingAdminReply(ticket)
          : selectedStatus
          ? ticket.status === selectedStatus
          : true;
      const matchesIssueType = selectedIssueType ? ticket.issueType === selectedIssueType : true;
      const matchesAssignee =
        assigneeFilter === 'ALL'
          ? true
          : assigneeFilter === 'MINE'
          ? ticket.assignedTo === currentAdminId
          : assigneeFilter === 'UNASSIGNED'
          ? !ticket.assignedTo
          : String(ticket.assignedTo) === assigneeFilter;
      if (!matchesStatus || !matchesIssueType || !matchesAssignee) return false;
      if (!q) return true;
      const hay = `${ticket.branchCode || ''} ${ticket.anydeskNumber || ''} ${
        ticket.details || ''
      } ${ticket.issueType || ''} ${ticket.reporterUsername || ''} ${
        ticket.assigneeUsername || ''
      }`.toLowerCase();
      return hay.includes(q);
    });

    const sorted = [...list];
    if (sortBy === 'oldest') {
      sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sortBy === 'sla') {
      sorted.sort((a, b) => {
        const aClosed = CLOSED_STATUSES.has(a.status) ? 1 : 0;
        const bClosed = CLOSED_STATUSES.has(b.status) ? 1 : 0;
        if (aClosed !== bClosed) return aClosed - bClosed;
        return new Date(a.createdAt) - new Date(b.createdAt);
      });
    } else {
      sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return sorted;
  }, [tickets, selectedStatus, selectedIssueType, assigneeFilter, currentAdminId, searchQuery, sortBy]);

  const [currentPage, setCurrentPage] = useState(1);

  const hasActiveFilters = Boolean(
    selectedStatus || selectedIssueType || assigneeFilter !== 'ALL' || searchQuery.trim()
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedStatus, selectedIssueType, assigneeFilter, searchQuery, sortBy]);

  const paginatedTickets = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredTickets.slice(start, start + PAGE_SIZE);
  }, [filteredTickets, currentPage]);

  const clearFilters = () => {
    setSelectedStatus('');
    setSelectedIssueType('');
    setAssigneeFilter('ALL');
    setSearchQuery('');
  };

  if (!loading && !isAuthorized) {
    return (
      <NavAdmin>
        <main className="w-full px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[440px] rounded-xl border border-line bg-surface p-8 text-center shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            <h1 className="text-lg font-bold text-navy">ไม่มีสิทธิ์เข้าถึง</h1>
            <p className="mt-2 text-sm text-ink-muted">
              {error || 'คุณต้องเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ (Admin) เพื่อใช้งานหน้านี้'}
            </p>
          </div>
        </main>
      </NavAdmin>
    );
  }

  return (
    <NavAdmin>
      <main className="w-full space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              Admin Ticket Dashboard
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              ติดตาม SLA มอบหมายงาน อัปเดตสถานะ และคลิกรหัสสาขาเพื่อดูรายละเอียดทั้งหมด
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/reports"
              className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-navy transition-colors hover:border-navy"
            >
              รายงานสถิติ (Reports)
            </Link>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting}
              className="cursor-pointer rounded-lg border border-navy bg-surface px-3.5 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white disabled:opacity-50"
            >
              {exporting ? 'กำลังส่งออก...' : 'Export CSV'}
            </button>
            <button
              type="button"
              onClick={fetchDashboardData}
              disabled={loading}
              className="cursor-pointer rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-hover disabled:opacity-50"
            >
              {loading ? 'กำลังโหลด...' : 'รีเฟรชข้อมูล'}
            </button>
          </div>
        </div>

        {/* Status / Error Banners */}
        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-sm font-medium text-[#065f46]"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              aria-label="ปิดข้อความแจ้งเตือน"
              className="cursor-pointer text-xs font-semibold underline"
            >
              ปิด
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-3 text-sm font-medium text-[#be123c]"
          >
            <span>{error}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={fetchDashboardData}
                className="cursor-pointer rounded-lg border border-[#be123c] bg-surface px-3 py-1 text-xs font-semibold text-[#be123c] hover:bg-[#be123c] hover:text-white"
              >
                ลองใหม่
              </button>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="ปิดข้อความผิดพลาด"
                className="cursor-pointer text-xs font-semibold underline"
              >
                ปิด
              </button>
            </div>
          </div>
        )}

        {/* KPI Status & SLA Filter Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {ticketStats.map((stat) => {
            const isActive = selectedStatus === stat.key;
            return (
              <button
                key={stat.label}
                type="button"
                onClick={() => setSelectedStatus(stat.key)}
                className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
                  isActive
                    ? 'border-brand bg-brand-soft/60 ring-1 ring-brand'
                    : 'border-line bg-surface hover:border-navy/40'
                }`}
              >
                <div className="truncate text-xs font-semibold text-ink-muted">{stat.label}</div>
                <div className={`mt-1 text-2xl font-bold tabular-nums ${stat.accent}`}>
                  {stat.count}
                </div>
              </button>
            );
          })}
        </div>

        {/* Main Ticket List Card */}
        <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          {/* Filter, Sort & Search Toolbar */}
          <div className="space-y-3 border-b border-line p-5">
            <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-2">
                {ISSUE_TYPES.map((item) => {
                  const active = selectedIssueType === item.value;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setSelectedIssueType(item.value)}
                      className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-navy text-white'
                          : 'border border-line bg-surface text-ink hover:border-navy hover:text-navy'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    setAssigneeFilter((prev) => (prev === 'MINE' ? 'ALL' : 'MINE'))
                  }
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    assigneeFilter === 'MINE'
                      ? 'bg-brand text-white'
                      : 'border border-line bg-surface text-ink hover:border-brand hover:text-brand'
                  }`}
                >
                  งานของฉัน
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAssigneeFilter((prev) => (prev === 'UNASSIGNED' ? 'ALL' : 'UNASSIGNED'))
                  }
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    assigneeFilter === 'UNASSIGNED'
                      ? 'bg-[#c2410c] text-white'
                      : 'border border-line bg-surface text-ink hover:border-[#c2410c] hover:text-[#c2410c]'
                  }`}
                >
                  ยังไม่มอบหมาย
                </button>
                {adminUsers.length > 0 && (
                  <select
                    aria-label="กรองตามผู้รับผิดชอบ"
                    value={
                      assigneeFilter === 'ALL' ||
                      assigneeFilter === 'MINE' ||
                      assigneeFilter === 'UNASSIGNED'
                        ? ''
                        : assigneeFilter
                    }
                    onChange={(e) => setAssigneeFilter(e.target.value || 'ALL')}
                    className="cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink outline-none focus:border-brand"
                  >
                    <option value="">ผู้รับผิดชอบทั้งหมด</option>
                    {adminUsers.map((admin) => (
                      <option key={admin.id} value={String(admin.id)}>
                        ทีม IT: {admin.username}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="w-full lg:w-80">
                <label htmlFor="admin-ticket-search" className="sr-only">
                  ค้นหา Ticket
                </label>
                <input
                  id="admin-ticket-search"
                  type="text"
                  placeholder="ค้นหาสาขา, ผู้แจ้ง, ผู้รับผิดชอบ..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-ink-muted">เรียงตาม:</span>
                {SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSortBy(opt.value)}
                      className={`cursor-pointer rounded-[9999px] px-3 py-1 font-semibold transition-colors ${
                        active
                          ? 'bg-brand-soft text-brand ring-1 ring-brand/40'
                          : 'bg-canvas text-ink-muted hover:text-navy'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 text-ink-muted">
                <span className="tabular-nums">
                  แสดง {filteredTickets.length} จาก {tickets.length} รายการ
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="cursor-pointer font-semibold text-brand hover:underline"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Table Content / Async States */}
          {loading && tickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16">
              <div className="mb-3 h-9 w-9 animate-spin rounded-[50%] border-[3px] border-line border-t-brand" />
              <p className="text-sm text-ink-muted">กำลังโหลดรายการ Ticket...</p>
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-semibold text-ink">
                {tickets.length === 0
                  ? 'ยังไม่มีรายการ Ticket ในระบบ'
                  : 'ไม่พบ Ticket ที่ตรงกับเงื่อนไขการค้นหา'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {tickets.length === 0
                  ? 'เมื่อผู้ใช้งานแจ้งปัญหาเข้ามา รายการจะปรากฏที่นี่'
                  : 'ลองล้างตัวกรองสถานะ ประเภทปัญหา หรือคำค้นหา'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 cursor-pointer rounded-lg border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
                >
                  ล้างตัวกรองทั้งหมด
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] table-fixed border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas font-semibold text-ink-muted">
                    <th className="w-[12%] px-5 py-3">Branch</th>
                    <th className="w-[35%] px-4 py-3">Topic</th>
                    <th className="w-[18%] px-4 py-3">Assignee</th>
                    <th className="w-[20%] px-4 py-3">Status</th>
                    <th className="w-[15%] px-5 py-3 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paginatedTickets.map((ticket) => {
                    const sla = getSlaBadge(ticket);
                    const awaitingReply = isAwaitingAdminReply(ticket);
                    const replyCount = Array.isArray(ticket.replies) ? ticket.replies.length : 0;
                    const isUpdating = updatingId === ticket._id;

                    return (
                      <tr
                        key={ticket._id}
                        className={`transition-colors hover:bg-canvas/70 ${
                          awaitingReply ? 'bg-brand-soft/20' : ''
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            to={`/admin/tickets/${ticket._id}`}
                            className="font-mono text-sm font-bold text-navy underline-offset-4 hover:text-brand hover:underline"
                          >
                            {ticket.branchCode || 'N/A'}
                          </Link>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-ink">
                              {ticket.issueType}
                            </span>
                            {awaitingReply && (
                              <span className="rounded-[9999px] bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">
                                รอตอบ
                              </span>
                            )}
                            {sla && (
                              <span
                                className={`rounded-[9999px] border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${sla.className}`}
                              >
                                {sla.label}
                              </span>
                            )}
                            {replyCount > 0 && (
                              <span className="rounded-[9999px] bg-canvas px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted tabular-nums">
                                {replyCount} ตอบ
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-ink-muted">
                            ผู้แจ้ง:{' '}
                            <span className="font-medium text-ink">
                              {ticket.reporterUsername || `User #${ticket.userId}`}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`มอบหมายผู้รับผิดชอบ Ticket ${ticket.branchCode || ticket._id}`}
                            value={ticket.assignedTo ?? ''}
                            disabled={isUpdating}
                            onChange={(e) => {
                              const val = e.target.value ? Number(e.target.value) : null;
                              updateTicketMeta(
                                ticket._id,
                                { assignedTo: val },
                                val
                                  ? 'มอบหมายผู้รับผิดชอบเรียบร้อยแล้ว'
                                  : 'ยกเลิกการมอบหมายเรียบร้อยแล้ว'
                              );
                            }}
                            className="w-full cursor-pointer rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-navy outline-none focus:border-brand disabled:opacity-50"
                          >
                            <option value="">Unassigned</option>
                            {adminUsers.map((admin) => (
                              <option key={admin.id} value={admin.id}>
                                {admin.username}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`เปลี่ยนสถานะ Ticket ${ticket.branchCode || ticket._id}`}
                            value={ticket.status || 'WAIT FOR ASSET'}
                            disabled={isUpdating}
                            onChange={(e) => updateTicketStatus(ticket._id, e.target.value)}
                            className="w-full cursor-pointer rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink outline-none focus:border-brand disabled:opacity-50"
                          >
                            {STATUS_OPTIONS.map((statusOption) => (
                              <option key={statusOption} value={statusOption}>
                                {statusOption}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 text-right text-ink-muted tabular-nums">
                          {formatDateTime(ticket.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
              <div className="px-5 pb-5">
                <Pagination
                  currentPage={currentPage}
                  totalItems={filteredTickets.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                  label="เปลี่ยนหน้า Ticket"
                />
              </div>
            </>
          )}
        </section>
      </main>
    </NavAdmin>
  );
};

export default AdminDashboard;
