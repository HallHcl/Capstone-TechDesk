import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';
import { useNavigate } from 'react-router-dom';
import NavAdmin from '../../components/layout/NavbarAdmin';
import { API_BASE } from '../../services/api';

const LEVEL_STYLES = {
  info: { label: 'ประชาสัมพันธ์', className: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]' },
  warning: { label: 'แจ้งเตือน', className: 'border-[#fde68a] bg-[#fef3c7] text-[#92400e]' },
  urgent: { label: 'ด่วนมาก', className: 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]' },
};

const AdminAnnouncements = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('/');
  const [level, setLevel] = useState('info');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const navigate = useNavigate();

  const handleAuthError = useCallback(
    (err) => {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return true;
      }
      return false;
    },
    [navigate]
  );

  const fetchAnnouncements = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/api/admin/announcements`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถโหลดรายการประกาศได้');
    } finally {
      setLoading(false);
    }
  }, [handleAuthError, navigate]);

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
      fetchAnnouncements();
    } catch {
      localStorage.removeItem('authToken');
      localStorage.removeItem('decodedToken');
      navigate('/login');
    }
  }, [fetchAnnouncements, navigate]);

  const resetForm = () => {
    setEditingId(null);
    setMessage('');
    setLink('/');
    setLevel('info');
    setIsActive(true);
  };

  const startEdit = (item) => {
    setEditingId(item._id);
    setMessage(item.message || '');
    setLink(item.link || '/');
    setLevel(item.level || 'info');
    setIsActive(item.isActive !== false);
    setNotice('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || !message.trim()) return;
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    const payload = {
      message: message.trim(),
      link: link.trim() || '/',
      level,
      isActive,
    };

    try {
      if (editingId) {
        const res = await axios.put(
          `${API_BASE}/api/admin/announcements/${editingId}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setNotice(res.data?.message || 'อัปเดตประกาศเรียบร้อยแล้ว');
      } else {
        const res = await axios.post(`${API_BASE}/api/admin/announcements`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setNotice(res.data?.message || 'สร้างประกาศเรียบร้อยแล้ว');
      }
      resetForm();
      await fetchAnnouncements();
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถบันทึกประกาศได้');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item) => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }
    try {
      await axios.put(
        `${API_BASE}/api/admin/announcements/${item._id}`,
        { isActive: !item.isActive },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNotice(!item.isActive ? 'เปิดแสดงประกาศแล้ว' : 'ซ่อนประกาศแล้ว');
      await fetchAnnouncements();
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถเปลี่ยนสถานะประกาศได้');
    }
  };

  const handleDelete = async (id) => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }
    try {
      await axios.delete(`${API_BASE}/api/admin/announcements/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      setNotice('ลบประกาศเรียบร้อยแล้ว');
      await fetchAnnouncements();
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถลบประกาศได้');
    }
  };

  const fieldClass =
    'w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20';

  return (
    <NavAdmin>
      <main className="w-full space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              จัดการประกาศระบบ (Announcements)
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              ข้อความประกาศที่เปิดใช้งานจะแสดงบนแถบข่าววิ่งหน้าเว็บให้ผู้ใช้งานทุกคนเห็นทันที
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAnnouncements}
            disabled={loading}
            className="cursor-pointer rounded-lg border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white disabled:opacity-50"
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
              onClick={fetchAnnouncements}
              className="cursor-pointer rounded-lg border border-[#be123c] bg-surface px-3 py-1 text-xs font-semibold text-[#be123c] hover:bg-[#be123c] hover:text-white"
            >
              ลองใหม่
            </button>
          </div>
        )}

        {/* Create / Edit Announcement Form */}
        <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-navy">
              {editingId ? 'แก้ไขประกาศ' : 'สร้างประกาศใหม่'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="cursor-pointer text-xs font-semibold text-ink-muted hover:text-navy hover:underline"
              >
                ยกเลิกการแก้ไข
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label htmlFor="announcement-message" className="mb-1.5 block text-xs font-semibold text-ink">
                  ข้อความประกาศ *
                </label>
                <input
                  id="announcement-message"
                  type="text"
                  required
                  maxLength={300}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="เช่น แจ้งปิดปรับปรุงระบบ VPN คืนวันเสาร์ 22:00-23:00 น."
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="announcement-level" className="mb-1.5 block text-xs font-semibold text-ink">
                  ระดับความสำคัญ
                </label>
                <select
                  id="announcement-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className={fieldClass}
                >
                  <option value="info">ประชาสัมพันธ์ (Info)</option>
                  <option value="warning">แจ้งเตือน (Warning)</option>
                  <option value="urgent">ด่วนมาก (Urgent)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label htmlFor="announcement-link" className="mb-1.5 block text-xs font-semibold text-ink">
                  ลิงก์ปลายทาง (เช่น /news, /ebooks หรือ https://...)
                </label>
                <input
                  id="announcement-link"
                  type="text"
                  maxLength={300}
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="/"
                  className={fieldClass}
                />
              </div>

              <div className="flex items-end justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-brand"
                  />
                  เปิดแสดงผลทันที
                </label>

                <button
                  type="submit"
                  disabled={saving || !message.trim()}
                  className="cursor-pointer rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
                >
                  {saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : 'เพิ่มประกาศ'}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Announcements List */}
        <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-base font-bold text-navy">รายการประกาศทั้งหมด</h2>
            <span className="rounded-[9999px] bg-navy-soft px-2.5 py-0.5 text-xs font-semibold text-navy tabular-nums">
              {items.length} รายการ
            </span>
          </div>

          {loading && items.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-ink-muted">
              กำลังโหลดรายการประกาศ...
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-semibold text-ink">ยังไม่มีประกาศในระบบ</p>
              <p className="mt-1 text-xs text-ink-muted">
                สร้างประกาศด้านบนเพื่อแสดงข้อความบนแถบข่าววิ่งหน้าหลัก
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {items.map((item) => {
                const style = LEVEL_STYLES[item.level] || LEVEL_STYLES.info;
                const isConfirming = confirmDeleteId === item._id;

                return (
                  <div
                    key={item._id}
                    className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-[9999px] border px-2.5 py-0.5 text-[11px] font-semibold ${style.className}`}
                        >
                          {style.label}
                        </span>
                        <span
                          className={`rounded-[9999px] px-2 py-0.5 text-[11px] font-semibold ${
                            item.isActive
                              ? 'bg-[#ecfdf5] text-[#065f46]'
                              : 'bg-canvas text-ink-muted'
                          }`}
                        >
                          {item.isActive ? 'กำลังแสดงผล' : 'ซ่อนอยู่'}
                        </span>
                        <span className="text-xs text-ink-muted">ลิงก์: {item.link || '/'}</span>
                      </div>
                      <p className="text-sm font-medium text-ink">{item.message}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy"
                      >
                        {item.isActive ? 'ซ่อน' : 'เปิดแสดง'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="cursor-pointer rounded-lg border border-navy bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                      >
                        แก้ไข
                      </button>
                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#be123c]">ยืนยันลบ?</span>
                          <button
                            type="button"
                            onClick={() => handleDelete(item._id)}
                            className="cursor-pointer rounded-lg bg-[#be123c] px-2.5 py-1.5 text-xs font-semibold text-white"
                          >
                            ลบเลย
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="cursor-pointer rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item._id)}
                          className="cursor-pointer rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-3 py-1.5 text-xs font-semibold text-[#be123c] hover:bg-[#be123c] hover:text-white"
                        >
                          ลบ
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </NavAdmin>
  );
};

export default AdminAnnouncements;
