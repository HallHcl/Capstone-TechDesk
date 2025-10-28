import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';
import { Link, useNavigate, useParams } from 'react-router-dom';
import NavAdmin from '../../components/layout/NavbarAdmin';
import StatusBadge from '../../components/common/StatusBadge';
import TicketAttachment from '../../components/common/TicketAttachment';
import TicketReplies from '../../components/common/TicketReplies';
import { API_BASE } from '../../services/api';

const STATUS_OPTIONS = [
  'WAIT FOR ASSET',
  'PENDING',
  'WORK IN PROGRESS',
  'CHECKING',
  'COMPLETED',
  'CANCELLED',
];

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'ต่ำ (LOW)' },
  { value: 'MEDIUM', label: 'ปกติ (MEDIUM)' },
  { value: 'HIGH', label: 'สูง (HIGH)' },
  { value: 'URGENT', label: 'เร่งด่วน (URGENT)' },
];

const CLOSED_STATUSES = new Set(['COMPLETED', 'CANCELLED']);

function getSlaBadge(ticket) {
  if (!ticket || CLOSED_STATUSES.has(ticket.status)) return null;
  const time = new Date(ticket.createdAt).getTime();
  if (Number.isNaN(time)) return null;
  const days = Math.max(0, Math.floor((Date.now() - time) / (1000 * 60 * 60 * 24)));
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

const AdminTicketDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState(null);
  const [adminUsers, setAdminUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);

  const fetchDetail = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };
    setLoading(true);
    try {
      const ticketRes = await axios.get(`${API_BASE}/api/tickets/${id}`, { headers });
      setTicket(ticketRes.data);
      setError('');

      try {
        const usersRes = await axios.get(`${API_BASE}/api/admin/users`, { headers });
        if (Array.isArray(usersRes.data)) {
          setAdminUsers(
            usersRes.data.filter((u) => u.role === 'admin' && u.isActive !== false)
          );
        }
      } catch {
        // Non-blocking
      }
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'ไม่สามารถโหลดรายละเอียด Ticket ได้');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }
    try {
      const decoded = jwtDecode(token);
      if (decoded.role !== 'admin') {
        navigate('/login');
        return;
      }
      fetchDetail();
    } catch {
      localStorage.removeItem('authToken');
      localStorage.removeItem('decodedToken');
      navigate('/login');
    }
  }, [fetchDetail, navigate]);

  const handleUpdateStatus = async (newStatus) => {
    const token = localStorage.getItem('authToken');
    if (!token || !ticket?._id) return;

    setUpdating(true);
    setError('');
    try {
      const res = await axios.put(
        `${API_BASE}/api/tickets/${ticket._id}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.ticket) {
        setTicket(res.data.ticket);
      }
      setNotice(`อัปเดตสถานะเป็น ${newStatus} เรียบร้อยแล้ว`);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'ไม่สามารถอัปเดตสถานะได้');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateMeta = async (payload, successMsg) => {
    const token = localStorage.getItem('authToken');
    if (!token || !ticket?._id) return;

    setUpdating(true);
    setError('');
    try {
      const res = await axios.put(`${API_BASE}/api/tickets/${ticket._id}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.ticket) {
        setTicket(res.data.ticket);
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
      setUpdating(false);
    }
  };

  const handleCopyAnydesk = async () => {
    if (!ticket?.anydeskNumber) return;
    try {
      await navigator.clipboard?.writeText(ticket.anydeskNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const sla = getSlaBadge(ticket);

  return (
    <NavAdmin>
      <main className="w-full space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb / Back Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Link
              to="/admin-dashboard"
              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-navy transition-colors hover:border-navy"
            >
              กลับหน้า Ticket Dashboard
            </Link>
            {ticket && (
              <span className="font-mono text-sm font-bold text-navy">
                / {ticket.branchCode || 'N/A'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={fetchDetail}
            disabled={loading}
            className="cursor-pointer rounded-lg border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-navy hover:border-navy disabled:opacity-50"
          >
            {loading ? 'กำลังโหลด...' : 'รีเฟรช'}
          </button>
        </div>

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
            <button
              type="button"
              onClick={fetchDetail}
              className="cursor-pointer rounded-lg border border-[#be123c] bg-surface px-3 py-1 text-xs font-semibold text-[#be123c] hover:bg-[#be123c] hover:text-white"
            >
              ลองใหม่
            </button>
          </div>
        )}

        {loading && !ticket ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface py-20">
            <div className="mb-3 h-9 w-9 animate-spin rounded-[50%] border-[3px] border-line border-t-brand" />
            <p className="text-sm text-ink-muted">กำลังโหลดรายละเอียด Ticket...</p>
          </div>
        ) : !ticket ? (
          <div className="rounded-xl border border-line bg-surface px-6 py-16 text-center">
            <p className="text-sm font-semibold text-ink">ไม่พบข้อมูล Ticket ที่ต้องการ</p>
            <Link
              to="/admin-dashboard"
              className="mt-4 inline-block rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-hover"
            >
              กลับหน้า Ticket Dashboard
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left 2/3: Description, Attachment & Two-Way Replies */}
            <section className="space-y-5 rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)] lg:col-span-2">
              <div className="border-b border-line pb-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <StatusBadge status={ticket.status} />
                  <span className="rounded-md border border-line bg-canvas px-2 py-0.5 font-mono text-xs font-bold text-navy">
                    {ticket.branchCode || 'N/A'}
                  </span>
                  {sla && (
                    <span
                      className={`rounded-[9999px] border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${sla.className}`}
                    >
                      {sla.label}
                    </span>
                  )}
                </div>
                <h1 className="text-xl font-bold text-navy sm:text-2xl">{ticket.issueType}</h1>
                <p className="mt-1 text-xs text-ink-muted tabular-nums">
                  แจ้งเมื่อ {formatDateTime(ticket.createdAt)} โดย{' '}
                  <span className="font-semibold text-ink">
                    {ticket.reporterUsername || `User #${ticket.userId}`}
                  </span>
                </p>
              </div>

              <div>
                <h2 className="text-xs font-bold text-ink-muted">รายละเอียดทั้งหมด (Description)</h2>
                <p className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-canvas/50 p-4 text-sm leading-relaxed text-ink">
                  {ticket.details}
                </p>
              </div>

              {ticket.attachment && (
                <div>
                  <h2 className="text-xs font-bold text-ink-muted">
                    {ticket.attachmentType === 'video' ? 'วิดีโอแนบ' : 'รูปภาพแนบ'}
                  </h2>
                  <TicketAttachment
                    attachment={ticket.attachment}
                    attachmentType={ticket.attachmentType}
                    maxHeightClass="max-h-96"
                  />
                </div>
              )}

              <TicketReplies
                ticket={ticket}
                currentRole="admin"
                onTicketUpdated={(updated) => setTicket(updated)}
              />
            </section>

            {/* Right 1/3: Ticket Info & Controls */}
            <aside className="space-y-4">
              <div className="rounded-xl border border-line bg-surface p-5 text-xs shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <h2 className="mb-4 border-b border-line pb-2 text-sm font-bold text-navy">
                  จัดการและข้อมูล Ticket
                </h2>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="detail-status" className="block font-semibold text-ink-muted">
                      สถานะ (Status)
                    </label>
                    <select
                      id="detail-status"
                      value={ticket.status || 'WAIT FOR ASSET'}
                      disabled={updating}
                      onChange={(e) => handleUpdateStatus(e.target.value)}
                      className="mt-1 w-full cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-brand disabled:opacity-50"
                    >
                      {STATUS_OPTIONS.map((statusOption) => (
                        <option key={statusOption} value={statusOption}>
                          {statusOption}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="detail-assignee" className="block font-semibold text-ink-muted">
                      ผู้รับผิดชอบ (Assignee)
                    </label>
                    <select
                      id="detail-assignee"
                      value={ticket.assignedTo ?? ''}
                      disabled={updating}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : null;
                        handleUpdateMeta(
                          { assignedTo: val },
                          val ? 'มอบหมายผู้รับผิดชอบเรียบร้อยแล้ว' : 'ยกเลิกการมอบหมายแล้ว'
                        );
                      }}
                      className="mt-1 w-full cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-navy outline-none focus:border-brand disabled:opacity-50"
                    >
                      <option value="">Unassigned</option>
                      {adminUsers.map((admin) => (
                        <option key={admin.id} value={admin.id}>
                          {admin.username}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="detail-priority" className="block font-semibold text-ink-muted">
                      ความสำคัญ (Priority)
                    </label>
                    <select
                      id="detail-priority"
                      value={ticket.priority || 'MEDIUM'}
                      disabled={updating}
                      onChange={(e) =>
                        handleUpdateMeta(
                          { priority: e.target.value },
                          `อัปเดตความสำคัญเป็น ${e.target.value} เรียบร้อยแล้ว`
                        )
                      }
                      className="mt-1 w-full cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-brand disabled:opacity-50"
                    >
                      {PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2.5 border-t border-line pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-muted">รหัสสาขา</span>
                      <span className="font-mono font-bold text-navy">
                        {ticket.branchCode || '-'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-muted">ผู้แจ้ง</span>
                      <span className="font-semibold text-ink">
                        {ticket.reporterUsername || `User #${ticket.userId}`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-muted">AnyDesk</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-ink">
                          {ticket.anydeskNumber || 'ไม่ได้ระบุ'}
                        </span>
                        {ticket.anydeskNumber && (
                          <button
                            type="button"
                            onClick={handleCopyAnydesk}
                            className="cursor-pointer font-semibold text-brand hover:underline"
                          >
                            {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-muted">วันที่แจ้ง</span>
                      <span className="tabular-nums text-ink">
                        {formatDateTime(ticket.createdAt)}
                      </span>
                    </div>
                    {ticket.updatedAt && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink-muted">อัปเดตล่าสุด</span>
                        <span className="tabular-nums text-ink">
                          {formatDateTime(ticket.updatedAt)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </NavAdmin>
  );
};

export default AdminTicketDetail;
