import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import NavAdmin from '../../components/layout/NavbarAdmin';
import Pagination from '../../components/common/Pagination';
import {
  fetchAdminEbooks,
  fetchAdminEbookById,
  createAdminEbook,
  updateAdminEbook,
  deleteAdminEbook,
  uploadEbookImage,
  resolveMediaUrl,
} from '../../services/ebookApi';

const PAGE_SIZE = 12;

const DEFAULT_CATEGORIES = ['Notebook', 'Printer', 'Network', 'Software', 'General'];

const createEmptyPage = () => ({
  title: '',
  content: '',
  imageUrl: '',
  isCover: false,
});

const createEmptyForm = () => ({
  title: '',
  description: '',
  category: '',
  coverImageUrl: '',
  isPublished: true,
  sortOrder: 0,
  pages: [createEmptyPage()],
});

const AdminEbooks = () => {
  const navigate = useNavigate();
  const [ebooks, setEbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Editor state
  const [mode, setMode] = useState('list'); // 'list' | 'create' | 'edit'
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState(null); // 'cover' | pageIndex
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, categoryFilter, searchQuery]);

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

  const loadEbooks = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const data = await fetchAdminEbooks(token);
      setEbooks(data);
      setError('');
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถโหลดรายการ E-book ได้');
    } finally {
      setLoading(false);
    }
  }, [navigate, handleAuthError]);

  useEffect(() => {
    loadEbooks();
  }, [loadEbooks]);

  const categories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    ebooks.forEach((b) => {
      if (b.category) set.add(b.category);
    });
    return Array.from(set);
  }, [ebooks]);

  const existingCategories = useMemo(() => {
    return Array.from(new Set(ebooks.map((b) => b.category).filter(Boolean)));
  }, [ebooks]);

  const filteredEbooks = useMemo(() => {
    return ebooks.filter((book) => {
      if (statusFilter === 'published' && !book.isPublished) return false;
      if (statusFilter === 'draft' && book.isPublished) return false;
      if (categoryFilter && book.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${book.title} ${book.description || ''} ${book.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ebooks, statusFilter, categoryFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredEbooks.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEbooks = filteredEbooks.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const startCreate = () => {
    setError('');
    setNotice('');
    setEditingId(null);
    setForm(createEmptyForm());
    setMode('create');
  };

  const startEdit = async (bookId) => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setError('');
    setNotice('');
    setLoadingDetail(true);
    try {
      const detail = await fetchAdminEbookById(bookId, token);
      setEditingId(detail._id);
      setForm({
        title: detail.title || '',
        description: detail.description || '',
        category: detail.category || '',
        coverImageUrl: detail.coverImageUrl || '',
        isPublished: Boolean(detail.isPublished),
        sortOrder: Number.isFinite(detail.sortOrder) ? detail.sortOrder : 0,
        pages:
          Array.isArray(detail.pages) && detail.pages.length > 0
            ? detail.pages.map((p) => ({
                title: p.title || '',
                content: p.content || '',
                imageUrl: p.imageUrl || '',
                isCover: Boolean(p.isCover),
              }))
            : [createEmptyPage()],
      });
      setMode('edit');
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถโหลดรายละเอียด E-book ได้');
    } finally {
      setLoadingDetail(false);
    }
  };

  const cancelEdit = () => {
    setMode('list');
    setEditingId(null);
    setError('');
  };

  const updatePageField = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      pages: prev.pages.map((page, idx) =>
        idx === index ? { ...page, [field]: value } : page
      ),
    }));
  };

  const addPage = () => {
    setForm((prev) => ({
      ...prev,
      pages: [...prev.pages, createEmptyPage()],
    }));
  };

  const removePage = (index) => {
    setForm((prev) => ({
      ...prev,
      pages: prev.pages.filter((_, idx) => idx !== index),
    }));
  };

  const movePage = (index, direction) => {
    setForm((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.pages.length) return prev;
      const nextPages = [...prev.pages];
      const [moved] = nextPages.splice(index, 1);
      nextPages.splice(targetIndex, 0, moved);
      return { ...prev, pages: nextPages };
    });
  };

  const handleUploadImage = async (file, target) => {
    if (!file) return;
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setUploadingTarget(target);
    setError('');
    try {
      const result = await uploadEbookImage(file, token);
      if (target === 'cover') {
        setForm((prev) => ({ ...prev, coverImageUrl: result.url }));
      } else {
        updatePageField(target, 'imageUrl', result.url);
      }
      setNotice('อัปโหลดรูปภาพเรียบร้อยแล้ว');
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'อัปโหลดรูปภาพไม่สำเร็จ');
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setError('');
    setNotice('');
    setSaving(true);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      coverImageUrl: form.coverImageUrl.trim(),
      isPublished: Boolean(form.isPublished),
      sortOrder: Number(form.sortOrder) || 0,
      pages: form.pages.map((p) => ({
        title: p.title.trim(),
        content: p.content,
        imageUrl: p.imageUrl.trim(),
        isCover: Boolean(p.isCover),
      })),
    };

    try {
      if (mode === 'edit' && editingId) {
        const res = await updateAdminEbook(editingId, payload, token);
        setNotice(res.message || 'บันทึกการแก้ไข E-book เรียบร้อยแล้ว');
      } else {
        const res = await createAdminEbook(payload, token);
        setNotice(res.message || 'สร้าง E-book เรียบร้อยแล้ว');
      }
      setMode('list');
      setEditingId(null);
      await loadEbooks();
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถบันทึก E-book ได้');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (bookId) => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setDeletingId(bookId);
    setError('');
    setNotice('');
    try {
      const res = await deleteAdminEbook(bookId, token);
      setNotice(res.message || 'ลบ E-book เรียบร้อยแล้ว');
      setConfirmDeleteId(null);
      await loadEbooks();
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(err.response?.data?.message || 'ไม่สามารถลบ E-book ได้');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <NavAdmin>
      <main className="w-full space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy">
              {mode === 'list'
                ? 'จัดการ E-book'
                : mode === 'create'
                ? 'สร้าง E-book ใหม่'
                : 'แก้ไข E-book'}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              {mode === 'list'
                ? 'เพิ่ม แก้ไข จัดเรียงหน้าเนื้อหา และควบคุมสถานะการเผยแพร่คู่มือในระบบ'
                : 'กำหนดข้อมูลหนังสือและเพิ่มหน้าเนื้อหาสำหรับแสดงผลในหน้าอ่าน E-book'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'list' ? (
              <>
                <button
                  type="button"
                  onClick={loadEbooks}
                  className="cursor-pointer rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
                >
                  รีเฟรช
                </button>
                <button
                  type="button"
                  onClick={startCreate}
                  className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
                >
                  สร้าง E-book ใหม่
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={cancelEdit}
                className="cursor-pointer rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-navy hover:text-navy"
              >
                กลับหน้ารายการ
              </button>
            )}
          </div>
        </div>

        {/* Feedback Banners */}
        {notice && (
          <div
            role="status"
            className="flex items-center justify-between rounded-xl border border-[#10b981]/40 bg-[#ecfdf5] px-4 py-3 text-sm font-medium text-[#065f46]"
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
            className="flex items-center justify-between rounded-xl border border-[#f43f5e]/40 bg-[#fff1f2] px-4 py-3 text-sm font-medium text-[#9f1239]"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="ปิดข้อความผิดพลาด"
              className="cursor-pointer text-xs font-semibold underline"
            >
              ปิด
            </button>
          </div>
        )}

        {loadingDetail && (
          <div className="rounded-xl border border-line bg-surface p-10 text-center text-sm text-ink-muted">
            กำลังโหลดข้อมูล E-book...
          </div>
        )}

        {/* LIST VIEW */}
        {mode === 'list' && !loadingDetail && (
          <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            <div className="mb-5 flex flex-col justify-between gap-4 border-b border-line pb-4 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: 'all', label: `ทั้งหมด (${ebooks.length})` },
                  {
                    key: 'published',
                    label: `เผยแพร่แล้ว (${ebooks.filter((b) => b.isPublished).length})`,
                  },
                  {
                    key: 'draft',
                    label: `ฉบับร่าง (${ebooks.filter((b) => !b.isPublished).length})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      statusFilter === tab.key
                        ? 'bg-navy text-white'
                        : 'border border-line bg-surface text-ink hover:border-navy hover:text-navy'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}

                {existingCategories.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pl-1">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('')}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        categoryFilter === ''
                          ? 'bg-brand-soft text-brand'
                          : 'text-ink-muted hover:text-navy'
                      }`}
                    >
                      ทุกหมวดหมู่
                    </button>
                    {existingCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          categoryFilter === cat
                            ? 'bg-brand-soft font-semibold text-brand'
                            : 'text-ink-muted hover:text-navy'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="w-full lg:w-72">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อ E-book หรือหมวดหมู่..."
                  className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-ink-muted">
                กำลังโหลดรายการ E-book...
              </div>
            ) : filteredEbooks.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-semibold text-ink">ยังไม่มี E-book ที่ตรงกับเงื่อนไข</p>
                <p className="mt-1 text-xs text-ink-muted">
                  กดปุ่ม &quot;สร้าง E-book ใหม่&quot; เพื่อเพิ่มคู่มือเล่มแรกเข้าสู่ระบบ
                </p>
                <button
                  type="button"
                  onClick={startCreate}
                  className="mt-4 cursor-pointer rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover"
                >
                  สร้าง E-book ใหม่
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-canvas text-xs font-semibold text-ink-muted">
                      <th scope="col" className="px-4 py-3">ชื่อ E-book</th>
                      <th scope="col" className="px-4 py-3">หมวดหมู่</th>
                      <th scope="col" className="px-4 py-3 text-right">จำนวนหน้า</th>
                      <th scope="col" className="px-4 py-3">สถานะ</th>
                      <th scope="col" className="px-4 py-3">อัปเดตล่าสุด</th>
                      <th scope="col" className="px-4 py-3 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {paginatedEbooks.map((book) => (
                      <tr key={book._id} className="hover:bg-canvas/60">
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-navy">{book.title}</div>
                          {book.description && (
                            <div className="mt-0.5 line-clamp-1 max-w-md text-xs text-ink-muted">
                              {book.description}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-ink">
                            {book.category}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-medium tabular-nums text-ink">
                          {book.pageCount} หน้า
                        </td>
                        <td className="px-4 py-3.5">
                          {book.isPublished ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857]">
                              <span className="h-2 w-2 rounded-[9999px] bg-[#10b981]" />
                              เผยแพร่แล้ว
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b45309]">
                              <span className="h-2 w-2 rounded-[9999px] bg-[#f59e0b]" />
                              ฉบับร่าง
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-ink-muted tabular-nums">
                          {book.updatedAt ? new Date(book.updatedAt).toLocaleDateString('th-TH') : '-'}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {confirmDeleteId === book._id ? (
                            <div className="inline-flex items-center gap-2">
                              <span className="text-xs font-medium text-[#be123c]">ยืนยันลบ?</span>
                              <button
                                type="button"
                                disabled={deletingId === book._id}
                                onClick={() => handleDelete(book._id)}
                                className="cursor-pointer rounded-md bg-[#be123c] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#9f1239] disabled:opacity-50"
                              >
                                {deletingId === book._id ? 'กำลังลบ...' : 'ลบเลย'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-canvas"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              {book.isPublished && (
                                <Link
                                  to={`/ebooks/${book._id}`}
                                  className="rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-navy hover:border-navy"
                                >
                                  เปิดอ่าน
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => startEdit(book._id)}
                                className="cursor-pointer rounded-md border border-navy bg-surface px-2.5 py-1 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                              >
                                แก้ไข
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(book._id)}
                                className="cursor-pointer rounded-md border border-[#f43f5e]/50 bg-surface px-2.5 py-1 text-xs font-semibold text-[#be123c] hover:bg-[#be123c] hover:text-white"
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
                <Pagination
                  currentPage={safePage}
                  totalItems={filteredEbooks.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                  label="เปลี่ยนหน้า E-book"
                />
              </>
            )}
          </section>
        )}

        {/* CREATE / EDIT FORM VIEW */}
        {mode !== 'list' && !loadingDetail && (
          <form onSubmit={handleSubmit} className="w-full space-y-6">
            {/* Section 1: Book Metadata */}
            <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
              <h2 className="mb-4 border-b border-line pb-3 text-base font-bold text-navy">
                ข้อมูลหนังสือ (Book Details)
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="ebook-title" className="mb-1 block text-xs font-semibold text-ink">
                    ชื่อ E-book *
                  </label>
                  <input
                    id="ebook-title"
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="เช่น คู่มือการใช้งานโน๊ตบุ้คเบื้องต้น"
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>

                <div>
                  <label htmlFor="ebook-category" className="mb-1 block text-xs font-semibold text-ink">
                    หมวดหมู่ (Category) *
                  </label>
                  <input
                    id="ebook-category"
                    type="text"
                    required
                    list="ebook-category-suggestions"
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    placeholder="เช่น Notebook, Printer, Network"
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                  <datalist id="ebook-category-suggestions">
                    {categories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="ebook-sort" className="mb-1 block text-xs font-semibold text-ink">
                    ลำดับการแสดงผล (ตัวเลขน้อยแสดงก่อน)
                  </label>
                  <input
                    id="ebook-sort"
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ebook-desc" className="mb-1 block text-xs font-semibold text-ink">
                    คำอธิบายสั้นๆ
                  </label>
                  <textarea
                    id="ebook-desc"
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="สรุปหัวข้อสำคัญของคู่มือเล่มนี้สำหรับแสดงในการ์ดหน้าแรก"
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ebook-cover" className="mb-1 block text-xs font-semibold text-ink">
                    รูปหน้าปก (วาง URL หรืออัปโหลดไฟล์ JPG/PNG/WEBP ไม่เกิน 5MB)
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="ebook-cover"
                      type="text"
                      value={form.coverImageUrl}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))
                      }
                      placeholder="/uploads/ebooks/... หรือ https://..."
                      className="flex-1 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white">
                      {uploadingTarget === 'cover' ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปปก'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="sr-only"
                        disabled={uploadingTarget !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadImage(file, 'cover');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  {resolveMediaUrl(form.coverImageUrl) && (
                    <div className="mt-2 flex items-center gap-3">
                      <img
                        src={resolveMediaUrl(form.coverImageUrl)}
                        alt="ตัวอย่างหน้าปก"
                        className="h-16 w-24 rounded-lg border border-line object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, coverImageUrl: '' }))}
                        className="cursor-pointer text-xs font-semibold text-[#be123c] hover:underline"
                      >
                        ลบรูปปก
                      </button>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, isPublished: e.target.checked }))
                      }
                      className="h-4 w-4 accent-brand"
                    />
                    <span>เผยแพร่ให้ผู้ใช้งานเปิดอ่านได้ทันที (หากไม่เลือกจะเก็บเป็นฉบับร่าง)</span>
                  </label>
                </div>
              </div>
            </section>

            {/* Section 2: Pages Editor */}
            <section className="rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <h2 className="text-base font-bold text-navy">
                    เนื้อหาแต่ละหน้า ({form.pages.length} หน้า)
                  </h2>
                  <p className="text-xs text-ink-muted">
                    แต่ละหน้าจะแสดงเป็น 1 หน้าใน E-book และใช้หัวข้อหน้าสร้างสารบัญอัตโนมัติ
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addPage}
                  className="cursor-pointer rounded-lg bg-navy px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-navy-hover"
                >
                  + เพิ่มหน้าใหม่
                </button>
              </div>

              {form.pages.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line bg-canvas p-8 text-center">
                  <p className="text-sm text-ink-muted">ยังไม่มีหน้าเนื้อหาในเล่มนี้</p>
                  <button
                    type="button"
                    onClick={addPage}
                    className="mt-3 cursor-pointer rounded-lg bg-navy px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-hover"
                  >
                    + เพิ่มหน้าแรก
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {form.pages.map((page, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-line bg-canvas/50 p-4"
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
                        <span className="text-xs font-bold text-navy">
                          หน้าที่ {index + 1}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <label className="mr-2 inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-muted">
                            <input
                              type="checkbox"
                              checked={page.isCover}
                              onChange={(e) => updatePageField(index, 'isCover', e.target.checked)}
                              className="h-3.5 w-3.5 accent-brand"
                            />
                            หน้าปก
                          </label>
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => movePage(index, -1)}
                            aria-label={`ย้ายหน้าที่ ${index + 1} ขึ้น`}
                            className="cursor-pointer rounded border border-line bg-surface px-2 py-1 text-xs font-semibold text-ink hover:border-navy disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            ขึ้น
                          </button>
                          <button
                            type="button"
                            disabled={index === form.pages.length - 1}
                            onClick={() => movePage(index, 1)}
                            aria-label={`ย้ายหน้าที่ ${index + 1} ลง`}
                            className="cursor-pointer rounded border border-line bg-surface px-2 py-1 text-xs font-semibold text-ink hover:border-navy disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            ลง
                          </button>
                          <button
                            type="button"
                            onClick={() => removePage(index)}
                            aria-label={`ลบหน้าที่ ${index + 1}`}
                            className="cursor-pointer rounded border border-[#f43f5e]/50 bg-surface px-2.5 py-1 text-xs font-semibold text-[#be123c] hover:bg-[#be123c] hover:text-white"
                          >
                            ลบหน้า
                          </button>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label
                            htmlFor={`page-title-${index}`}
                            className="mb-1 block text-xs font-semibold text-ink"
                          >
                            หัวข้อหน้า *
                          </label>
                          <input
                            id={`page-title-${index}`}
                            type="text"
                            required
                            value={page.title}
                            onChange={(e) => updatePageField(index, 'title', e.target.value)}
                            placeholder={`เช่น ขั้นตอนที่ ${index + 1}: การตั้งค่าเบื้องต้น`}
                            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`page-content-${index}`}
                            className="mb-1 block text-xs font-semibold text-ink"
                          >
                            เนื้อหา (รองรับการขึ้นบรรทัดใหม่และเลขข้อ)
                          </label>
                          <textarea
                            id={`page-content-${index}`}
                            rows={5}
                            value={page.content}
                            onChange={(e) => updatePageField(index, 'content', e.target.value)}
                            placeholder={'1. เปิดโปรแกรม...\n2. เลือกเมนูตั้งค่า...'}
                            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm leading-relaxed text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`page-image-${index}`}
                            className="mb-1 block text-xs font-semibold text-ink"
                          >
                            รูปประกอบหน้า (ไม่บังคับ)
                          </label>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              id={`page-image-${index}`}
                              type="text"
                              value={page.imageUrl}
                              onChange={(e) => updatePageField(index, 'imageUrl', e.target.value)}
                              placeholder="/uploads/ebooks/... หรือ https://..."
                              className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                            />
                            <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-navy bg-surface px-3.5 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white">
                              {uploadingTarget === index ? 'กำลังอัปโหลด...' : 'อัปโหลดรูป'}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                className="sr-only"
                                disabled={uploadingTarget !== null}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleUploadImage(file, index);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                          {resolveMediaUrl(page.imageUrl) && (
                            <div className="mt-2 flex items-center gap-3">
                              <img
                                src={resolveMediaUrl(page.imageUrl)}
                                alt={`ตัวอย่างรูปหน้าที่ ${index + 1}`}
                                className="h-16 w-24 rounded-lg border border-line object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => updatePageField(index, 'imageUrl', '')}
                                className="cursor-pointer text-xs font-semibold text-[#be123c] hover:underline"
                              >
                                ลบรูป
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Form Footer */}
            <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
              <button
                type="button"
                onClick={cancelEdit}
                className="cursor-pointer rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-canvas"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving || uploadingTarget !== null}
                className="cursor-pointer rounded-lg bg-brand px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? 'กำลังบันทึก...' : 'บันทึก E-book'}
              </button>
            </div>
          </form>
        )}
      </main>
    </NavAdmin>
  );
};

export default AdminEbooks;
