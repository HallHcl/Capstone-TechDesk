import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';
import { useNavigate } from 'react-router-dom';
import NavAdmin from '../../components/layout/NavbarAdmin';
import Pagination from '../../components/common/Pagination';
import { API_BASE } from '../../services/api';

const PAGE_SIZE = 15;

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [currentAdminId, setCurrentAdminId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('user');
  const [creating, setCreating] = useState(false);

  // Inline password reset
  const [resetTargetId, setResetTargetId] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [savingUserId, setSavingUserId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = users.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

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

  const fetchUsers = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/api/admin/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUsers(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้');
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
      setCurrentAdminId(decoded.userId || null);
      fetchUsers();
    } catch {
      localStorage.removeItem('authToken');
      localStorage.removeItem('decodedToken');
      navigate('/login');
    }
  }, [fetchUsers, navigate]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (creating) return;
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setCreating(true);
    setError('');
    setNotice('');
    try {
      const response = await axios.post(
        `${API_BASE}/api/admin/users`,
        { username: username.trim(), password, role },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setUsername('');
      setPassword('');
      setRole('user');
      setNotice(response.data?.message || 'สร้างบัญชีผู้ใช้งานเรียบร้อยแล้ว');
      await fetchUsers();
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถสร้างบัญชีผู้ใช้งานได้');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateUser = async (targetUserId, payload, successMsg) => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setSavingUserId(targetUserId);
    setError('');
    setNotice('');
    try {
      const response = await axios.put(`${API_BASE}/api/admin/users/${targetUserId}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data?.user) {
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUserId ? response.data.user : u))
        );
      } else {
        await fetchUsers();
      }
      setNotice(successMsg || response.data?.message || 'อัปเดตข้อมูลผู้ใช้งานเรียบร้อยแล้ว');
      if (payload.password) {
        setResetTargetId(null);
        setNewPassword('');
      }
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถอัปเดตข้อมูลผู้ใช้งานได้');
    } finally {
      setSavingUserId(null);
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
              จัดการผู้ใช้งาน (Users)
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              สร้างบัญชี User/Admin เปลี่ยนสิทธิ์ รีเซ็ตรหัสผ่าน และเปิด/ระงับการใช้งาน
            </p>
          </div>
          <button
            type="button"
            onClick={fetchUsers}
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
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={fetchUsers}
                className="cursor-pointer rounded-lg border border-[#be123c] bg-surface px-3 py-1 text-xs font-semibold text-[#be123c] hover:bg-[#be123c] hover:text-white"
              >
                ลองใหม่
              </button>
              <button
                type="button"
                onClick={() => setError('')}
                aria-label="ปิดข้อความผิดพลาด"
                className="cursor-pointer text-xs font-semibold underline"
              >
                ปิด
              </button>
            </div>
          </div>
        )}

        {/* Create User Card */}
        <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <h2 className="mb-4 text-base font-bold text-navy">เพิ่มบัญชีผู้ใช้งานใหม่</h2>
          <form onSubmit={handleCreateUser} className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label htmlFor="new-user-username" className="mb-1.5 block text-xs font-semibold text-ink">
                Username *
              </label>
              <input
                id="new-user-username"
                type="text"
                required
                minLength={3}
                maxLength={50}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="เช่น staff_bkk02"
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor="new-user-password" className="mb-1.5 block text-xs font-semibold text-ink">
                รหัสผ่าน (อย่างน้อย 6 ตัวอักษร) *
              </label>
              <input
                id="new-user-password"
                type="password"
                required
                minLength={6}
                maxLength={100}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่าน"
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor="new-user-role" className="mb-1.5 block text-xs font-semibold text-ink">
                สิทธิ์การใช้งาน (Role) *
              </label>
              <select
                id="new-user-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className={fieldClass}
              >
                <option value="user">User (ผู้ใช้งานทั่วไป)</option>
                <option value="admin">Admin (ผู้ดูแลระบบ)</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={creating}
                className="w-full cursor-pointer rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
              >
                {creating ? 'กำลังสร้าง...' : 'สร้างบัญชี'}
              </button>
            </div>
          </form>
        </section>

        {/* Users Table */}
        <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-base font-bold text-navy">รายชื่อผู้ใช้งานทั้งหมด</h2>
            <span className="rounded-[9999px] bg-navy-soft px-2.5 py-0.5 text-xs font-semibold text-navy tabular-nums">
              {users.length} บัญชี
            </span>
          </div>

          {loading && users.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14">
              <div className="mb-3 h-8 w-8 animate-spin rounded-[50%] border-[3px] border-line border-t-brand" />
              <p className="text-sm text-ink-muted">กำลังโหลดรายชื่อผู้ใช้งาน...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-ink-muted">
              ยังไม่มีบัญชีผู้ใช้งานในระบบ
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-xs font-semibold text-ink-muted">
                    <th className="px-4 py-3">User ID</th>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">สถานะ</th>
                    <th className="px-4 py-3 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paginatedUsers.map((u) => {
                    const isSelf = u.id === currentAdminId;
                    const isSaving = savingUserId === u.id;
                    const isResetting = resetTargetId === u.id;

                    return (
                      <tr key={u.id} className="align-middle hover:bg-canvas/50">
                        <td className="px-4 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                          {u.id}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-navy">
                          {u.username}
                          {isSelf && (
                            <span className="ml-2 rounded-[9999px] bg-navy-soft px-2 py-0.5 text-[11px] font-semibold text-navy">
                              บัญชีของคุณ
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`เปลี่ยน Role ของ ${u.username}`}
                            value={u.role}
                            disabled={isSelf || isSaving}
                            onChange={(e) =>
                              handleUpdateUser(
                                u.id,
                                { role: e.target.value },
                                `เปลี่ยนสิทธิ์ ${u.username} เป็น ${e.target.value} แล้ว`
                              )
                            }
                            className="cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink outline-none focus:border-brand disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-[9999px] border px-2.5 py-0.5 text-xs font-semibold ${
                              u.isActive !== false
                                ? 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46]'
                                : 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]'
                            }`}
                          >
                            {u.isActive !== false ? 'ใช้งานปกติ' : 'ถูกระงับ'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {isResetting ? (
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <input
                                type="password"
                                aria-label={`รหัสผ่านใหม่สำหรับ ${u.username}`}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="รหัสผ่านใหม่ (6+ ตัว)"
                                className="w-40 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink outline-none focus:border-brand"
                              />
                              <button
                                type="button"
                                disabled={isSaving || newPassword.length < 6}
                                onClick={() =>
                                  handleUpdateUser(
                                    u.id,
                                    { password: newPassword },
                                    `รีเซ็ตรหัสผ่านของ ${u.username} เรียบร้อยแล้ว`
                                  )
                                }
                                className="cursor-pointer rounded-lg bg-brand px-3 py-1 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                              >
                                บันทึก
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTargetId(null);
                                  setNewPassword('');
                                }}
                                className="cursor-pointer rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink hover:bg-canvas"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => {
                                  setResetTargetId(u.id);
                                  setNewPassword('');
                                }}
                                className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy hover:bg-navy-soft disabled:opacity-50"
                              >
                                รีเซ็ตรหัสผ่าน
                              </button>
                              <button
                                type="button"
                                disabled={isSelf || isSaving}
                                onClick={() =>
                                  handleUpdateUser(
                                    u.id,
                                    { isActive: u.isActive === false },
                                    u.isActive === false
                                      ? `เปิดใช้งานบัญชี ${u.username} แล้ว`
                                      : `ระงับการใช้งานบัญชี ${u.username} แล้ว`
                                  )
                                }
                                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                  u.isActive !== false
                                    ? 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c] hover:bg-[#be123c] hover:text-white'
                                    : 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46] hover:bg-[#065f46] hover:text-white'
                                }`}
                              >
                                {u.isActive !== false ? 'ระงับบัญชี' : 'เปิดใช้งาน'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
              <div className="px-5 pb-5">
                <Pagination
                  currentPage={safePage}
                  totalItems={users.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                  label="เปลี่ยนหน้าผู้ใช้งาน"
                />
              </div>
            </>
          )}
        </section>
      </main>
    </NavAdmin>
  );
};

export default AdminUsers;
