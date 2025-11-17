import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import Pagination from '../../components/common/Pagination';
import { fetchPublicEbooks, resolveMediaUrl } from '../../services/ebookApi';

const PAGE_SIZE = 12;

const EbooksPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [ebooks, setEbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const selectedCategory = searchParams.get('category') || '';

  const loadEbooks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPublicEbooks();
      setEbooks(data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'ไม่สามารถโหลดรายการ E-book ได้');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEbooks();
  }, [loadEbooks]);

  const categories = useMemo(() => {
    return Array.from(new Set(ebooks.map((b) => b.category).filter(Boolean)));
  }, [ebooks]);

  const filteredEbooks = useMemo(() => {
    return ebooks.filter((book) => {
      if (selectedCategory && book.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const text = `${book.title} ${book.description || ''} ${book.category || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [ebooks, selectedCategory, searchQuery]);

  const setCategory = (cat) => {
    if (!cat) {
      setSearchParams({});
    } else {
      setSearchParams({ category: cat });
    }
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
                <span>IT Knowledge &amp; E-book Library</span>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                คลังคู่มือ E-book
              </h1>
              <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-white/85">
                เลือกหมวดหมู่หรือค้นหาคู่มือการใช้งานที่ต้องการเปิดอ่าน
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 lg:col-span-5">
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums">
                  {loading ? '-' : ebooks.length}
                </div>
                <div className="mt-1 text-xs text-white/80">คู่มือทั้งหมด</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums">
                  {loading ? '-' : categories.length}
                </div>
                <div className="mt-1 text-xs text-white/80">หมวดหมู่</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold text-[#ff85b3] tabular-nums">
                  {loading ? '-' : filteredEbooks.length}
                </div>
                <div className="mt-1 text-xs text-white/80">ผลลัพธ์ที่แสดง</div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          {/* Unified Filter Bar */}
          <section className="-mt-5 mb-8 rounded-xl border border-line bg-surface p-4 shadow-[0_8px_24px_-6px_rgba(15,23,42,0.08)] sm:p-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCategory('')}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selectedCategory === ''
                      ? 'bg-navy text-white'
                      : 'border border-line bg-surface text-ink hover:border-navy hover:text-navy'
                  }`}
                >
                  ทั้งหมด ({ebooks.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      selectedCategory === cat
                        ? 'bg-brand text-white'
                        : 'border border-line bg-surface text-ink hover:border-brand hover:text-brand'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="w-full lg:w-72">
                <label htmlFor="ebooks-search" className="sr-only">
                  ค้นหาคู่มือ
                </label>
                <input
                  id="ebooks-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="พิมพ์ชื่อคู่มือหรือหมวดหมู่..."
                  className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>
          </section>

        {loading ? (
          <div className="rounded-xl border border-line bg-surface px-6 py-12 text-center text-sm text-ink-muted">
            กำลังโหลดรายการ E-book...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-[#f43f5e]/40 bg-surface px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#be123c]">{error}</p>
            <button
              type="button"
              onClick={loadEbooks}
              className="mt-3 cursor-pointer rounded-lg border border-line bg-surface px-4 py-1.5 text-xs font-semibold text-navy hover:border-navy"
            >
              ลองใหม่อีกครั้ง
            </button>
          </div>
        ) : filteredEbooks.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface px-6 py-12 text-center">
            <p className="text-sm font-semibold text-ink">
              {ebooks.length === 0
                ? 'ยังไม่มี E-book ที่เผยแพร่ในระบบ'
                : 'ไม่พบ E-book ที่ตรงกับคำค้นหาหรือหมวดหมู่ที่เลือก'}
            </p>
            {(selectedCategory || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setCategory('');
                  setSearchQuery('');
                }}
                className="mt-3 cursor-pointer rounded-lg border border-line bg-surface px-4 py-1.5 text-xs font-semibold text-navy hover:border-brand hover:text-brand"
              >
                ล้างตัวกรอง
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredEbooks
              .slice((Math.min(currentPage, Math.max(1, Math.ceil(filteredEbooks.length / PAGE_SIZE))) - 1) * PAGE_SIZE, Math.min(currentPage, Math.max(1, Math.ceil(filteredEbooks.length / PAGE_SIZE))) * PAGE_SIZE)
              .map((ebook) => {
              const coverSrc = resolveMediaUrl(ebook.coverImageUrl);
              return (
                <article
                  key={ebook._id}
                  className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_8px_rgba(15,23,42,0.05)] transition-transform duration-200 hover:-translate-y-1"
                >
                  {coverSrc ? (
                    <div className="h-44 w-full overflow-hidden border-b border-line bg-canvas">
                      <img
                        src={coverSrc}
                        alt={ebook.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-36 items-center justify-between border-b border-line bg-navy-soft px-6">
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-surface text-brand shadow-sm">
                        <svg
                          viewBox="0 0 24 24"
                          className="h-6 w-6"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v16H6.5A2.5 2.5 0 0 0 4 22V6.5Zm16 0A2.5 2.5 0 0 0 17.5 4H12v16h5.5a2.5 2.5 0 0 1 2.5 2V6.5Z"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                      <span className="rounded-md bg-navy px-2.5 py-1 text-xs font-semibold text-white">
                        {ebook.category}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-md border border-line bg-canvas px-2 py-0.5 font-semibold text-navy">
                        {ebook.category}
                      </span>
                      <span className="font-medium text-ink-muted tabular-nums">
                        {ebook.pageCount} หน้า
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-navy">{ebook.title}</h2>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                      {ebook.description || 'เปิดอ่านรายละเอียดและขั้นตอนการใช้งานในเล่ม'}
                    </p>

                    <div className="mt-5">
                      <Link
                        to={`/ebooks/${ebook._id}`}
                        className="inline-flex items-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
                      >
                        เปิดอ่านคู่มือ
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {!loading && !error && (
          <Pagination
            currentPage={currentPage}
            totalItems={filteredEbooks.length}
            pageSize={PAGE_SIZE}
            onPageChange={(page) => {
              setCurrentPage(page);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            label="เปลี่ยนหน้าคลัง E-book"
          />
        )}
        </div>
      </main>
    </Layout>
  );
};

export default EbooksPage;
