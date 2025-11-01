import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';
import { Link, useNavigate } from 'react-router-dom';
import NavAdmin from '../../components/layout/NavbarAdmin';
import { API_BASE } from '../../services/api';

const STATUS_COLORS = {
  'WAIT FOR ASSET': '#d97706',
  PENDING: '#ea580c',
  'WORK IN PROGRESS': '#2563eb',
  CHECKING: '#7c3aed',
  COMPLETED: '#059669',
  CANCELLED: '#e11d48',
};

const PRIORITY_LABELS = {
  LOW: { label: 'ต่ำ (LOW)', color: '#64748b' },
  MEDIUM: { label: 'ปกติ (MEDIUM)', color: '#2563eb' },
  HIGH: { label: 'สูง (HIGH)', color: '#ea580c' },
  URGENT: { label: 'เร่งด่วน (URGENT)', color: '#dc2626' },
};

function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

function formatResolutionTime(hours) {
  if (hours === null || hours === undefined) return 'ยังไม่มีข้อมูล';
  if (hours < 24) return `${hours} ชม.`;
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days} วัน`;
}

const AdminReports = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();

  const fetchAnalytics = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const response = await axios.get(`${API_BASE}/api/tickets/analytics${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setAnalytics(response.data);
      setError('');
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'ไม่สามารถโหลดข้อมูลรายงานสถิติได้');
    } finally {
      setLoading(false);
    }
  }, [navigate, statusFilter]);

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
      fetchAnalytics();
    } catch {
      localStorage.removeItem('authToken');
      localStorage.removeItem('decodedToken');
      navigate('/login');
    }
  }, [fetchAnalytics, navigate]);

  const handleExportCsv = async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setExporting(true);
    setError('');
    setNotice('');
    try {
      const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const response = await axios.get(`${API_BASE}/api/tickets/export${query}`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `techdesk-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice('ดาวน์โหลดรายงาน CSV เรียบร้อยแล้ว');
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError('ไม่สามารถส่งออกรายงาน CSV ได้');
    } finally {
      setExporting(false);
    }
  };

  // Compute Donut Chart segments for byStatus
  const renderStatusDonut = () => {
    const items = analytics?.byStatus || [];
    const total = analytics?.total || 0;
    const radius = 58;
    const circumference = 2 * Math.PI * radius;

    if (total === 0) {
      return (
        <div className="flex h-44 items-center justify-center text-xs text-ink-muted">
          ยังไม่มีข้อมูล Ticket
        </div>
      );
    }

    let offset = 0;
    const segments = items
      .filter((item) => item.count > 0)
      .map((item) => {
        const fraction = item.count / total;
        const dash = fraction * circumference;
        const segment = {
          ...item,
          color: STATUS_COLORS[item.status] || '#64748b',
          dashArray: `${dash} ${circumference - dash}`,
          dashOffset: -offset,
          pct: Math.round(fraction * 100),
        };
        offset += dash;
        return segment;
      });

    return (
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0">
          <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" role="img" aria-label="กราฟสัดส่วนสถานะ Ticket">
            <circle cx="80" cy="80" r={radius} fill="none" stroke="#e2e5ee" strokeWidth="22" />
            {segments.map((seg) => (
              <circle
                key={seg.status}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="22"
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold text-navy tabular-nums">{total}</span>
            <span className="text-[11px] font-semibold text-ink-muted">ทั้งหมด</span>
          </div>
        </div>

        <ul className="w-full flex-1 space-y-2 text-xs">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            return (
              <li key={item.status} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-[9999px]"
                    style={{ backgroundColor: STATUS_COLORS[item.status] || '#64748b' }}
                  />
                  {item.status}
                </span>
                <span className="font-semibold text-navy tabular-nums">
                  {item.count} ({pct}%)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  // Compute 14-day Trend Bar Chart
  const renderDailyTrendChart = () => {
    const trend = analytics?.dailyTrend || [];
    if (trend.length === 0) {
      return (
        <div className="flex h-52 items-center justify-center text-xs text-ink-muted">
          ยังไม่มีข้อมูลแนวโน้มรายวัน
        </div>
      );
    }

    const maxVal = Math.max(
      1,
      ...trend.map((d) => Math.max(d.created || 0, d.completed || 0))
    );
    const chartHeight = 160;
    const barGroupWidth = 54;
    const svgWidth = trend.length * barGroupWidth + 24;

    return (
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${chartHeight + 48}`}
          className="h-56 w-full min-w-[680px]"
          role="img"
          aria-label="กราฟแท่งแนวโน้ม Ticket 14 วันล่าสุด"
        >
          {/* Horizontal guide lines */}
          {[0, 0.5, 1].map((ratio) => {
            const y = chartHeight - ratio * (chartHeight - 24) + 12;
            const labelVal = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line
                  x1="28"
                  x2={svgWidth - 8}
                  y1={y}
                  y2={y}
                  stroke="#e2e5ee"
                  strokeDasharray="3 3"
                />
                <text x="4" y={y + 4} fontSize="10" fill="#5c6073">
                  {labelVal}
                </text>
              </g>
            );
          })}

          {trend.map((day, idx) => {
            const xBase = 34 + idx * barGroupWidth;
            const createdH = ((day.created || 0) / maxVal) * (chartHeight - 24);
            const completedH = ((day.completed || 0) / maxVal) * (chartHeight - 24);
            const yCreated = chartHeight - createdH + 12;
            const yCompleted = chartHeight - completedH + 12;

            return (
              <g key={day.date}>
                {/* Created bar */}
                <rect
                  x={xBase}
                  y={yCreated}
                  width="16"
                  height={Math.max(2, createdH)}
                  rx="3"
                  fill="#2d266b"
                />
                {day.created > 0 && (
                  <text
                    x={xBase + 8}
                    y={yCreated - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#2d266b"
                  >
                    {day.created}
                  </text>
                )}

                {/* Completed bar */}
                <rect
                  x={xBase + 19}
                  y={yCompleted}
                  width="16"
                  height={Math.max(2, completedH)}
                  rx="3"
                  fill="#10b981"
                />
                {day.completed > 0 && (
                  <text
                    x={xBase + 27}
                    y={yCompleted - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#047857"
                  >
                    {day.completed}
                  </text>
                )}

                {/* Date label */}
                <text
                  x={xBase + 17}
                  y={chartHeight + 30}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#5c6073"
                >
                  {formatShortDate(day.date)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  const completionRate =
    analytics && analytics.total > 0
      ? Math.round((analytics.completedCount / analytics.total) * 100)
      : 0;

  return (
    <NavAdmin>
      <main className="w-full space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              รายงานและสถิติระบบ Ticket (Reports)
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              ภาพรวมแนวโน้มการแจ้งซ่อม สถานะ SLA ภาระงานทีม IT และส่งออกรายงาน CSV
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin-dashboard"
              className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-navy transition-colors hover:border-navy"
            >
              กลับหน้าจัดการ Ticket
            </Link>
            <select
              aria-label="กรองรายงานตามสถานะ"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-brand"
            >
              <option value="">ทุกสถานะ (ทั้งหมด)</option>
              <option value="WAIT FOR ASSET">WAIT FOR ASSET</option>
              <option value="PENDING">PENDING</option>
              <option value="WORK IN PROGRESS">WORK IN PROGRESS</option>
              <option value="CHECKING">CHECKING</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting}
              className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
            >
              {exporting ? 'กำลังส่งออก...' : 'Export CSV'}
            </button>
            <button
              type="button"
              onClick={fetchAnalytics}
              disabled={loading}
              className="cursor-pointer rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-hover disabled:opacity-50"
            >
              {loading ? 'กำลังโหลด...' : 'รีเฟรช'}
            </button>
          </div>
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
              onClick={fetchAnalytics}
              className="cursor-pointer rounded-lg border border-[#be123c] bg-surface px-3 py-1 text-xs font-semibold text-[#be123c] hover:bg-[#be123c] hover:text-white"
            >
              ลองใหม่
            </button>
          </div>
        )}

        {loading && !analytics ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface py-20">
            <div className="mb-3 h-9 w-9 animate-spin rounded-[50%] border-[3px] border-line border-t-brand" />
            <p className="text-sm text-ink-muted">กำลังประมวลผลรายงานสถิติ...</p>
          </div>
        ) : !analytics ? (
          <div className="rounded-xl border border-line bg-surface px-6 py-16 text-center text-sm text-ink-muted">
            ไม่พบข้อมูลรายงานสถิติ
          </div>
        ) : (
          <>
            {/* Executive KPI Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <div className="text-xs font-semibold text-ink-muted">Ticket ทั้งหมด</div>
                <div className="mt-1 text-2xl font-bold text-navy tabular-nums">
                  {analytics.total}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <div className="text-xs font-semibold text-ink-muted">กำลังดำเนินการ</div>
                <div className="mt-1 text-2xl font-bold text-[#1d4ed8] tabular-nums">
                  {analytics.openCount}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <div className="text-xs font-semibold text-ink-muted">เกิน SLA (&gt;3 วัน)</div>
                <div className="mt-1 text-2xl font-bold text-[#be123c] tabular-nums">
                  {analytics.overdueCount}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <div className="text-xs font-semibold text-ink-muted">ยังไม่มอบหมาย</div>
                <div className="mt-1 text-2xl font-bold text-[#c2410c] tabular-nums">
                  {analytics.unassignedCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <div className="text-xs font-semibold text-ink-muted">อัตราปิดงานสำเร็จ</div>
                <div className="mt-1 text-2xl font-bold text-[#047857] tabular-nums">
                  {completionRate}%
                </div>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <div className="text-xs font-semibold text-ink-muted">เวลาเฉลี่ยปิดงาน</div>
                <div className="mt-1 text-xl font-bold text-navy tabular-nums">
                  {formatResolutionTime(analytics.avgResolutionHours)}
                </div>
              </div>
            </div>

            {/* 14-Day Daily Trend Chart */}
            <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-navy">
                    แนวโน้มการแจ้งซ่อมและการปิดงาน (14 วันล่าสุด)
                  </h2>
                  <p className="text-xs text-ink-muted">
                    เปรียบเทียบจำนวน Ticket ที่แจ้งเข้ามาใหม่กับที่ปิดงานสำเร็จในแต่ละวัน
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-navy">
                    <span className="h-2.5 w-2.5 rounded-[3px] bg-navy" aria-hidden="true" />
                    แจ้งใหม่
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#047857]">
                    <span className="h-2.5 w-2.5 rounded-[3px] bg-[#10b981]" aria-hidden="true" />
                    ปิดงานแล้ว
                  </span>
                </div>
              </div>
              {renderDailyTrendChart()}
            </section>

            {/* Status Donut + Admin Workload */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <h2 className="mb-4 text-base font-bold text-navy">สัดส่วนตามสถานะ Ticket</h2>
                {renderStatusDonut()}
              </section>

              <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-navy">
                    ภาระงานผู้รับผิดชอบ (Assigned Admin)
                  </h2>
                  <span className="rounded-[9999px] bg-canvas px-2.5 py-0.5 text-xs font-semibold text-ink-muted tabular-nums">
                    ยังไม่มอบหมาย: {analytics.unassignedCount ?? 0}
                  </span>
                </div>
                {(analytics.byAssignee || []).length === 0 ? (
                  <p className="py-10 text-center text-xs text-ink-muted">
                    ยังไม่มีข้อมูลผู้รับผิดชอบ
                  </p>
                ) : (
                  <div className="space-y-3.5 text-xs">
                    {analytics.byAssignee.map((admin) => {
                      const maxTotal = Math.max(
                        1,
                        ...analytics.byAssignee.map((a) => a.total || 0)
                      );
                      const openPct = Math.round((admin.open / maxTotal) * 100);
                      const donePct = Math.round((admin.completed / maxTotal) * 100);
                      return (
                        <div key={admin.adminId} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-navy">{admin.username}</span>
                            <span className="text-ink-muted tabular-nums">
                              กำลังทำ <strong className="text-[#1d4ed8]">{admin.open}</strong> ·
                              ปิดแล้ว <strong className="text-[#047857]">{admin.completed}</strong> ·
                              รวม <strong className="text-navy">{admin.total}</strong>
                            </span>
                          </div>
                          <div className="flex h-2.5 w-full overflow-hidden rounded-[9999px] bg-canvas">
                            <div
                              className="h-full bg-[#2563eb]"
                              style={{ width: `${openPct}%` }}
                              title={`กำลังทำ ${admin.open}`}
                            />
                            <div
                              className="h-full bg-[#10b981]"
                              style={{ width: `${donePct}%` }}
                              title={`ปิดแล้ว ${admin.completed}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Top Branches + Issue Type & Priority */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <h2 className="mb-4 text-base font-bold text-navy">
                  สาขาที่แจ้งปัญหาบ่อยที่สุด (Top Branches)
                </h2>
                {(analytics.topBranches || []).length === 0 ? (
                  <p className="py-8 text-center text-xs text-ink-muted">ยังไม่มีข้อมูล</p>
                ) : (
                  <div className="space-y-3 text-xs">
                    {analytics.topBranches.map((branch, idx) => {
                      const max = analytics.topBranches[0]?.count || 1;
                      const pct = Math.round((branch.count / max) * 100);
                      return (
                        <div key={branch.branchCode} className="space-y-1">
                          <div className="flex justify-between font-semibold">
                            <span className="text-navy">
                              {idx + 1}. {branch.branchCode}
                            </span>
                            <span className="text-ink-muted tabular-nums">
                              {branch.count} Ticket
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-[9999px] bg-canvas">
                            <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="space-y-5 rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                <div>
                  <h2 className="mb-3 text-base font-bold text-navy">สัดส่วนตามประเภทปัญหา</h2>
                  {(analytics.byIssueType || []).length === 0 ? (
                    <p className="text-xs text-ink-muted">ยังไม่มีข้อมูล</p>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {analytics.byIssueType.map((item) => {
                        const pct =
                          analytics.total > 0
                            ? Math.round((item.count / analytics.total) * 100)
                            : 0;
                        return (
                          <div key={item.label} className="space-y-1">
                            <div className="flex justify-between gap-2 font-semibold">
                              <span className="truncate text-ink">{item.label}</span>
                              <span className="shrink-0 text-navy tabular-nums">
                                {item.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-[9999px] bg-canvas">
                              <div className="h-full bg-navy" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="border-t border-line pt-4">
                  <h2 className="mb-3 text-base font-bold text-navy">
                    แยกตามระดับความสำคัญ (Priority)
                  </h2>
                  <div className="space-y-2 text-xs">
                    {(analytics.byPriority || []).map((item) => {
                      const pct =
                        analytics.total > 0 ? Math.round((item.count / analytics.total) * 100) : 0;
                      const meta = PRIORITY_LABELS[item.priority] || PRIORITY_LABELS.MEDIUM;
                      return (
                        <div key={item.priority} className="flex items-center gap-3">
                          <span className="w-28 shrink-0 font-medium text-ink">{meta.label}</span>
                          <div className="h-2.5 flex-1 overflow-hidden rounded-[9999px] bg-canvas">
                            <div
                              className="h-full"
                              style={{ width: `${pct}%`, backgroundColor: meta.color }}
                            />
                          </div>
                          <span className="w-10 text-right font-semibold text-navy tabular-nums">
                            {item.count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </NavAdmin>
  );
};

export default AdminReports;
