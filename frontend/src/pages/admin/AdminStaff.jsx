import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import NavAdmin from '../../components/layout/NavbarAdmin';
import { API_BASE } from '../../services/api';

const PRESET_RESPONSIBILITIES = [
  'CCTV',
  'Printer',
  'Notebook',
  'เบิก/เปลี่ยนอุปกรณ์',
  'Network/VPN',
  'POS/Software',
];

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  position: '',
  ext3cx: '',
  responsibilitiesText: '',
  isIntern: false,
  isActive: true,
  userId: '',
};

const AdminStaff = () => {
  const [staffList, setStaffList] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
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

  const fetchData = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [staffRes, usersRes] = await Promise.all([
        axios.get(`${API_BASE}/api/admin/staff`, { headers }),
        axios.get(`${API_BASE}/api/admin/users`, { headers }),
      ]);
      setStaffList(Array.isArray(staffRes.data) ? staffRes.data : []);
      setUsers(
        Array.isArray(usersRes.data)
          ? usersRes.data.filter((u) => u.role === 'admin')
          : []
      );
      setError('');
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถโหลดข้อมูลพนักงานได้');
    } finally {
      setLoading(false);
    }
  }, [handleAuthError, navigate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const togglePresetResp = (label) => {
    const current = form.responsibilitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.includes(label);
    const next = exists ? current.filter((s) => s !== label) : [...current, label];
    setForm((prev) => ({ ...prev, responsibilitiesText: next.join(', ') }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setForm({
      firstName: item.firstName || '',
      lastName: item.lastName || '',
      position: item.position || '',
      ext3cx: item.ext3cx || '',
      responsibilitiesText: Array.isArray(item.responsibilities)
        ? item.responsibilities.join(', ')
        : '',
      isIntern: Boolean(item.isIntern),
      isActive: item.isActive !== false,
      userId: item.userId ? String(item.userId) : '',
    });
    setNotice('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      position: form.position.trim(),
      ext3cx: form.ext3cx.trim(),
      responsibilities: form.responsibilitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isIntern: form.isIntern,
      isActive: form.isActive,
      userId: form.userId ? Number(form.userId) : null,
    };

    try {
      const headers = { Authorization: `Bearer ${token}` };
      if (editingId) {
        const res = await axios.put(`${API_BASE}/api/admin/staff/${editingId}`, payload, {
          headers,
        });
        setNotice(res.data?.message || 'อัปเดตข้อมูลพนักงานเรียบร้อยแล้ว');
      } else {
        const res = await axios.post(`${API_BASE}/api/admin/staff`, payload, { headers });
        setNotice(res.data?.message || 'เพิ่มข้อมูลพนักงานเรียบร้อยแล้ว');
      }
      resetForm();
      await fetchData();
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถบันทึกข้อมูลพนักงานได้');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const res = await axios.delete(`${API_BASE}/api/admin/staff/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setConfirmDeleteId(null);
      setNotice(res.data?.message || 'ลบข้อมูลพนักงานเรียบร้อยแล้ว');
      if (editingId === id) resetForm();
      await fetchData();
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถลบข้อมูลพนักงานได้');
    }
  };

  return (
    <NavAdmin>
      <main className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            จัดการทำเนียบพนักงาน IT
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            เพิ่ม แก้ไข หรือกำหนดหน้าที่ความรับผิดชอบ เบอร์โทรศัพท์ และเบอร์ภายใน 3CX ของทีมงานและนักศึกษาฝึกงาน
          </p>
        </div>

        {notice && (
          <div
            role="status"
            className="mb-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              aria-label="ปิดข้อความแจ้งเตือน"
              className="ml-4 text-emerald-700 hover:text-emerald-950"
            >
              ×
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between rounded-lg border border-[#f43f5e]/40 bg-[#fff1f2] px-4 py-3 text-sm font-medium text-[#be123c]"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="ปิดข้อความผิดพลาด"
              className="ml-4 text-[#be123c] hover:text-ink"
            >
              ×
            </button>
          </div>
        )}

        <div className="space-y-6">
          {/* Form (Top) */}
          <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-navy">
                {editingId ? 'แก้ไขข้อมูลพนักงาน' : 'เพิ่มพนักงานใหม่'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-ink-muted hover:text-navy"
                >
                  กลับไปเพิ่มพนักงานใหม่
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label htmlFor="staff-firstname" className="mb-1 block text-xs font-semibold text-navy">
                    ชื่อ *
                  </label>
                  <input
                    id="staff-firstname"
                    type="text"
                    required
                    value={form.firstName}
                    onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>
                <div>
                  <label htmlFor="staff-lastname" className="mb-1 block text-xs font-semibold text-navy">
                    นามสกุล *
                  </label>
                  <input
                    id="staff-lastname"
                    type="text"
                    required
                    value={form.lastName}
                    onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>
                <div>
                  <label htmlFor="staff-position" className="mb-1 block text-xs font-semibold text-navy">
                    ตำแหน่ง *
                  </label>
                  <input
                    id="staff-position"
                    type="text"
                    required
                    placeholder="เช่น IT Support, Network Engineer, นักศึกษาฝึกงาน"
                    value={form.position}
                    onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>

                <div>
                  <label htmlFor="staff-3cx" className="mb-1 block text-xs font-semibold text-navy">
                    เบอร์ภายใน 3CX
                  </label>
                  <input
                    id="staff-3cx"
                    type="text"
                    placeholder="เช่น 101"
                    value={form.ext3cx}
                    onChange={(e) => setForm((p) => ({ ...p, ext3cx: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>
                <div>
                  <label htmlFor="staff-userid" className="mb-1 block text-xs font-semibold text-navy">
                    เชื่อมโยงบัญชี Login (Admin)
                  </label>
                  <select
                    id="staff-userid"
                    value={form.userId}
                    onChange={(e) => setForm((p) => ({ ...p, userId: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="">-- ไม่เชื่อมโยงบัญชี --</option>
                    {users.map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        #{u.id} — {u.username} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="staff-resp" className="mb-1 block text-xs font-semibold text-navy">
                  หน้าที่รับผิดชอบ (คั่นด้วย , )
                </label>
                <input
                  id="staff-resp"
                  type="text"
                  placeholder="CCTV, Printer, Notebook, เบิก/เปลี่ยนอุปกรณ์"
                  value={form.responsibilitiesText}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, responsibilitiesText: e.target.value }))
                  }
                  className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRESET_RESPONSIBILITIES.map((preset) => {
                    const active = form.responsibilitiesText
                      .split(',')
                      .map((s) => s.trim())
                      .includes(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => togglePresetResp(preset)}
                        className={`rounded-[9999px] border px-3 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-brand bg-brand text-white'
                            : 'border-line bg-canvas text-ink-muted hover:border-brand hover:text-brand'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                <div className="flex flex-wrap gap-5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-navy">
                    <input
                      type="checkbox"
                      checked={form.isIntern}
                      onChange={(e) => setForm((p) => ({ ...p, isIntern: e.target.checked }))}
                      className="h-4 w-4 accent-brand"
                    />
                    นักศึกษาฝึกงาน
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-navy">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                      className="h-4 w-4 accent-brand"
                    />
                    แสดงในทำเนียบพนักงาน
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center rounded-lg bg-brand px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-60"
                  >
                    {saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : 'เพิ่มพนักงาน'}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="inline-flex items-center justify-center rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink-muted hover:bg-canvas"
                    >
                      ยกเลิก
                    </button>
                  )}
                </div>
              </div>
            </form>
          </section>

          {/* List (Bottom) */}
          <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-navy">
                รายชื่อพนักงานทั้งหมด ({staffList.length})
              </h2>
            </div>

            {loading ? (
              <div className="py-10 text-center text-sm text-ink-muted">กำลังโหลดข้อมูล...</div>
            ) : staffList.length === 0 ? (
              <div className="py-10 text-center text-sm text-ink-muted">
                ยังไม่มีข้อมูลพนักงานในระบบ
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-canvas text-ink-muted">
                      <th className="px-3 py-2.5 font-semibold">ชื่อ-นามสกุล / ตำแหน่ง</th>
                      <th className="px-3 py-2.5 font-semibold">เบอร์ภายใน 3CX</th>
                      <th className="px-3 py-2.5 font-semibold">หน้าที่รับผิดชอบ</th>
                      <th className="px-3 py-2.5 text-right font-semibold">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {staffList.map((item) => (
                      <tr key={item._id} className="align-top">
                        <td className="px-3 py-3">
                          <div className="font-bold text-navy">
                            {item.firstName} {item.lastName}
                          </div>
                          <div className="text-ink-muted">{item.position}</div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.isIntern && (
                              <span className="rounded-[9999px] bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand">
                                ฝึกงาน
                              </span>
                            )}
                            {item.isActive === false && (
                              <span className="rounded-[9999px] bg-canvas px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                                ปิดการแสดง
                              </span>
                            )}
                            {item.username && (
                              <span className="rounded-[9999px] bg-navy-soft px-2 py-0.5 text-[10px] font-semibold text-navy">
                                @{item.username}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                          <span className="rounded-md bg-navy-soft px-2 py-0.5 font-semibold text-navy">
                            3CX: {item.ext3cx || '-'}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1">
                            {(item.responsibilities || []).map((r) => (
                              <span
                                key={r}
                                className="rounded border border-line bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-navy"
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          {confirmDeleteId === item._id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDelete(item._id)}
                                className="rounded bg-[#be123c] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#9f1239]"
                              >
                                ลบเลย
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded border border-line px-2 py-1 text-[11px] font-semibold text-ink-muted hover:bg-canvas"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleEdit(item)}
                                className="font-semibold text-navy hover:text-brand"
                              >
                                แก้ไข
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item._id)}
                                className="font-semibold text-[#be123c] hover:underline"
                              >
                                ลบ
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </NavAdmin>
  );
};

export default AdminStaff;
