import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import { API_BASE } from '../../services/api';

function getInitials(firstName = '', lastName = '') {
  const f = firstName.trim().slice(0, 1);
  const l = lastName.trim().slice(0, 1);
  return `${f}${l}` || 'IT';
}

const StaffDirectory = () => {
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedResp, setSelectedResp] = useState('');
  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'staff' | 'intern'
  const [copiedId, setCopiedId] = useState(null);

  const navigate = useNavigate();

  const fetchStaff = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/api/staff`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setStaffList(Array.isArray(res.data) ? res.data : []);
      setError('');
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'ไม่สามารถโหลดรายชื่อพนักงาน IT ได้');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleCopy3cx = (id, ext) => {
    if (!ext) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(ext).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const allResponsibilities = useMemo(() => {
    const set = new Set();
    staffList.forEach((s) => {
      if (Array.isArray(s.responsibilities)) {
        s.responsibilities.forEach((r) => set.add(r));
      }
    });
    return Array.from(set);
  }, [staffList]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffList.filter((s) => {
      if (roleFilter === 'staff' && s.isIntern) return false;
      if (roleFilter === 'intern' && !s.isIntern) return false;
      if (selectedResp && !(s.responsibilities || []).includes(selectedResp)) return false;
      if (!q) return true;
      const hay = [
        s.firstName,
        s.lastName,
        s.position,
        s.ext3cx,
        s.username,
        ...(s.responsibilities || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [staffList, searchQuery, selectedResp, roleFilter]);

  const fullTimeStaff = useMemo(() => filteredStaff.filter((s) => !s.isIntern), [filteredStaff]);
  const internStaff = useMemo(() => filteredStaff.filter((s) => s.isIntern), [filteredStaff]);

  const totalInterns = useMemo(() => staffList.filter((s) => s.isIntern).length, [staffList]);
  const totalFullTime = staffList.length - totalInterns;
  const total3cx = useMemo(() => staffList.filter((s) => Boolean(s.ext3cx)).length, [staffList]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedResp('');
    setRoleFilter('all');
  };

  return (
    <Layout>
      <main className="pb-12">
        {/* Command Banner */}
        <section className="bg-[linear-gradient(120deg,#211c52_0%,#2d266b_65%,#d8006c_145%)] text-white">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-6 px-4 py-9 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-[9999px] border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/95">
                <span className="h-2 w-2 rounded-[9999px] bg-[#34d399]" aria-hidden="true" />
                <span>IT Operations &amp; 3CX Directory</span>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                ทีมงาน IT Support และเบอร์ติดต่อภายใน
              </h1>
              <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-white/85">
                ค้นหาผู้รับผิดชอบตามระบบงาน และกดคัดลอกเบอร์ภายใน 3CX ของทีมงานที่ดูแลสาขาได้ทันที
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 lg:col-span-5">
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums">
                  {loading ? '-' : totalFullTime}
                </div>
                <div className="mt-1 text-xs text-white/80">พนักงานประจำ</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums">
                  {loading ? '-' : totalInterns}
                </div>
                <div className="mt-1 text-xs text-white/80">นักศึกษาฝึกงาน</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold text-[#ff85b3] tabular-nums">
                  {loading ? '-' : total3cx}
                </div>
                <div className="mt-1 text-xs text-white/80">คู่สาย 3CX</div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          {/* Unified Filter Bar */}
          <section className="-mt-5 mb-8 rounded-xl border border-line bg-surface p-4 shadow-[0_8px_24px_-6px_rgba(15,23,42,0.08)] sm:p-5">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-center">
              <div className="relative lg:col-span-6">
                <label htmlFor="staff-search" className="sr-only">
                  ค้นหาพนักงาน
                </label>
                <svg
                  viewBox="0 0 24 24"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path
                    d="M21 21l-4.35-4.35M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <input
                  id="staff-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อ ตำแหน่ง เบอร์ 3CX หรือระบบที่ดูแล (เช่น CCTV, Printer)..."
                  className="w-full rounded-lg border border-line bg-canvas/50 py-2.5 pl-10 pr-3.5 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/20"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 lg:col-span-6 lg:justify-end">
                <div className="inline-flex rounded-lg border border-line bg-canvas p-1">
                  {[
                    { key: 'all', label: 'ทั้งหมด' },
                    { key: 'staff', label: 'พนักงานประจำ' },
                    { key: 'intern', label: 'นักศึกษาฝึกงาน' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setRoleFilter(tab.key)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                        roleFilter === tab.key
                          ? 'bg-navy text-white shadow-sm'
                          : 'text-ink-muted hover:text-navy'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {(searchQuery || selectedResp || roleFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
              </div>
            </div>

            {allResponsibilities.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                <span className="mr-1 text-xs font-semibold text-ink-muted">ระบบที่ดูแล:</span>
                <button
                  type="button"
                  onClick={() => setSelectedResp('')}
                  className={`rounded-[9999px] px-3 py-1 text-xs font-semibold transition-colors ${
                    selectedResp === ''
                      ? 'bg-navy text-white'
                      : 'bg-canvas text-ink-muted hover:bg-navy-soft hover:text-navy'
                  }`}
                >
                  ทั้งหมด
                </button>
                {allResponsibilities.map((resp) => (
                  <button
                    key={resp}
                    type="button"
                    onClick={() => setSelectedResp(resp === selectedResp ? '' : resp)}
                    className={`rounded-[9999px] px-3 py-1 text-xs font-semibold transition-colors ${
                      selectedResp === resp
                        ? 'bg-brand text-white'
                        : 'bg-canvas text-ink-muted hover:bg-brand-soft hover:text-brand'
                    }`}
                  >
                    {resp}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Content */}
          {loading ? (
            <div className="rounded-xl border border-line bg-surface px-6 py-14 text-center text-sm text-ink-muted">
              กำลังโหลดข้อมูลทีมงาน IT Support...
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-xl border border-[#f43f5e]/40 bg-surface px-6 py-10 text-center"
            >
              <p className="text-sm font-medium text-[#be123c]">{error}</p>
              <button
                type="button"
                onClick={fetchStaff}
                className="mt-4 inline-flex items-center rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
              >
                ลองใหม่อีกครั้ง
              </button>
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface px-6 py-12 text-center">
              <p className="text-sm font-semibold text-navy">ไม่พบข้อมูลพนักงานที่ตรงกับเงื่อนไข</p>
              <p className="mt-1 text-xs text-ink-muted">
                ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองเพื่อดูรายชื่อทั้งหมด
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 inline-flex items-center rounded-lg border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
              >
                แสดงทีมงานทั้งหมด
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Full-Time Staff */}
              {fullTimeStaff.length > 0 && (
                <section>
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-navy">
                      ทีมวิศวกรและเจ้าหน้าที่ IT ประจำ ({fullTimeStaff.length})
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {fullTimeStaff.map((person) => (
                      <article
                        key={person._id}
                        className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all hover:border-navy/40 hover:shadow-[0_10px_24px_-10px_rgba(45,38,107,0.18)]"
                      >
                        <div className="absolute inset-x-0 top-0 h-1 bg-navy transition-colors group-hover:bg-brand" />

                        <div>
                          {/* Header: Avatar + Name + 3CX Dial */}
                          <div className="flex items-start justify-between gap-3 pt-1">
                            <div className="flex items-center gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-sm font-bold text-white">
                                {getInitials(person.firstName, person.lastName)}
                              </div>
                              <div>
                                <h3 className="text-base font-bold leading-snug text-navy">
                                  {person.firstName} {person.lastName}
                                </h3>
                                <p className="text-xs font-medium text-ink-muted">
                                  {person.position}
                                </p>
                              </div>
                            </div>

                            {person.ext3cx && (
                              <button
                                type="button"
                                onClick={() => handleCopy3cx(person._id, person.ext3cx)}
                                title="คลิกเพื่อคัดลอกเบอร์ 3CX"
                                className="shrink-0 rounded-lg border border-navy/15 bg-navy-soft px-2.5 py-1.5 text-right transition-colors hover:border-brand hover:bg-brand-soft"
                              >
                                <span className="block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                                  {copiedId === person._id ? 'คัดลอกแล้ว' : '3CX'}
                                </span>
                                <span className="block text-sm font-bold text-navy tabular-nums">
                                  {person.ext3cx}
                                </span>
                              </button>
                            )}
                          </div>

                          {/* Responsibilities */}
                          <div className="mt-4">
                            <p className="mb-2 text-[11px] font-semibold text-ink-muted">
                              หน้าที่รับผิดชอบ
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {(person.responsibilities || []).map((resp) => (
                                <span
                                  key={resp}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1 text-xs font-semibold text-navy"
                                >
                                  <span
                                    className="h-1.5 w-1.5 rounded-[9999px] bg-brand"
                                    aria-hidden="true"
                                  />
                                  {resp}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Footer */}
                        <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5 text-xs">
                          <span className="font-semibold text-navy tabular-nums">
                            {person.ext3cx ? `เบอร์ภายใน 3CX: ${person.ext3cx}` : 'ไม่มีเบอร์ภายใน 3CX'}
                          </span>

                          {person.username && (
                            <span className="rounded-[9999px] bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                              @{person.username}
                            </span>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* Interns Section */}
              {internStaff.length > 0 && (
                <section>
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-navy">
                      ทีมนักศึกษาฝึกงาน ({internStaff.length})
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {internStaff.map((person) => (
                      <article
                        key={person._id}
                        className="flex flex-col justify-between gap-4 rounded-xl border border-brand/25 border-l-4 border-l-brand bg-surface p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center"
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-sm font-bold text-brand">
                            {getInitials(person.firstName, person.lastName)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-navy">
                                {person.firstName} {person.lastName}
                              </h3>
                              <span className="rounded-[9999px] bg-brand px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                นักศึกษาฝึกงาน
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs font-medium text-ink-muted">
                              {person.position}
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {(person.responsibilities || []).map((resp) => (
                                <span
                                  key={resp}
                                  className="rounded-md border border-brand/20 bg-brand-soft/60 px-2 py-0.5 text-[11px] font-semibold text-brand"
                                >
                                  {resp}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-line pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                          {person.ext3cx && (
                            <button
                              type="button"
                              onClick={() => handleCopy3cx(person._id, person.ext3cx)}
                              title="คลิกเพื่อคัดลอกเบอร์ 3CX"
                              className="rounded-lg border border-brand/25 bg-brand-soft px-3 py-1.5 text-right transition-colors hover:bg-brand hover:text-white"
                            >
                              <span className="block text-[10px] font-semibold uppercase tracking-wider opacity-80">
                                {copiedId === person._id ? 'คัดลอกแล้ว' : '3CX'}
                              </span>
                              <span className="block text-sm font-bold tabular-nums">
                                {person.ext3cx}
                              </span>
                            </button>
                          )}
                          {person.username && (
                            <span className="rounded-[9999px] bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                              @{person.username}
                            </span>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </main>
    </Layout>
  );
};

export default StaffDirectory;
