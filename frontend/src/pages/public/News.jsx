import React, { useEffect, useState, useCallback, useMemo } from 'react';
import axios from 'axios';
import Layout from '../../components/layout/Layout';
import { API_BASE } from '../../services/api';

const PAGE_SIZE = 9;

const News = () => {
  const [articles, setArticles] = useState([]);
  const [sources, setSources] = useState([]);
  const [cachedAt, setCachedAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedSource, setSelectedSource] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [failedImages, setFailedImages] = useState({});

  const markImageFailed = (id) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const loadNews = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const response = await axios.get(`${API_BASE}/api/news`, {
        params: forceRefresh ? { refresh: '1' } : undefined,
      });
      const data = response.data || {};
      setArticles(Array.isArray(data.articles) ? data.articles : []);
      setSources(Array.isArray(data.sources) ? data.sources : []);
      setCachedAt(data.cachedAt || '');
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'ไม่สามารถโหลดข่าวสาร IT ได้ในขณะนี้');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNews(false);
  }, [loadNews]);

  useEffect(() => {
    if (!selectedArticle) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedArticle(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedArticle]);

  const filteredArticles = useMemo(() => {
    return articles.filter((item) => {
      if (selectedSource && item.source !== selectedSource) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const text = `${item.title} ${item.description || ''} ${item.source || ''}`.toLowerCase();
        return text.includes(q);
      }
      return true;
    });
  }, [articles, selectedSource, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSource, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedArticles = filteredArticles.slice(startIndex, startIndex + PAGE_SIZE);

  const goToPage = (page) => {
    const next = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(next);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const formatDate = (iso) => {
    if (!iso) return '-';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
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
                <span>IT News &amp; Security Feed</span>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                ข่าวสาร IT และเทคโนโลยี
              </h1>
              <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-white/85">
                รวมข่าวสารด้านไอที ความปลอดภัยไซเบอร์ และเทคโนโลยีล่าสุดจากแหล่งข่าว IT ภาษาไทย
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 lg:col-span-5">
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums">
                  {loading ? '-' : articles.length}
                </div>
                <div className="mt-1 text-xs text-white/80">ข่าวทั้งหมด</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums">
                  {loading ? '-' : sources.length}
                </div>
                <div className="mt-1 text-xs text-white/80">แหล่งข่าว</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <div className="text-2xl font-bold text-[#ff85b3] tabular-nums">
                  {cachedAt
                    ? new Date(cachedAt).toLocaleTimeString('th-TH', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '-'}
                </div>
                <div className="mt-1 text-xs text-white/80">อัปเดตล่าสุด</div>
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
                  onClick={() => setSelectedSource('')}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selectedSource === ''
                      ? 'bg-navy text-white'
                      : 'border border-line bg-surface text-ink hover:border-navy hover:text-navy'
                  }`}
                >
                  ทั้งหมด ({articles.length})
                </button>
                {sources.map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSelectedSource(src)}
                    className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      selectedSource === src
                        ? 'bg-brand text-white'
                        : 'border border-line bg-surface text-ink hover:border-brand hover:text-brand'
                    }`}
                  >
                    {src}
                  </button>
                ))}
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <div className="w-full sm:w-64">
                  <label htmlFor="news-search" className="sr-only">
                    ค้นหาข่าวสาร IT
                  </label>
                  <input
                    id="news-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาหัวข้อข่าว..."
                    className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => loadNews(true)}
                  disabled={refreshing || loading}
                  className="cursor-pointer whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {refreshing ? 'กำลังอัปเดต...' : 'รีเฟรชข่าว'}
                </button>
              </div>
            </div>
          </section>

        {/* States & Content */}
        {loading ? (
          <div className="rounded-xl border border-line bg-surface px-6 py-14 text-center">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-[50%] border-[3px] border-line border-t-brand" />
            <p className="text-sm text-ink-muted">กำลังโหลดข่าวสาร IT ล่าสุด...</p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-[#f43f5e]/40 bg-surface px-6 py-10 text-center"
          >
            <p className="text-sm font-semibold text-[#be123c]">{error}</p>
            <button
              type="button"
              onClick={() => loadNews(true)}
              className="mt-3 cursor-pointer rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-hover"
            >
              ลองใหม่อีกครั้ง
            </button>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface px-6 py-12 text-center">
            <p className="text-sm font-semibold text-ink">ไม่พบข่าวสารที่ตรงกับเงื่อนไข</p>
            {(selectedSource || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSource('');
                  setSearchQuery('');
                }}
                className="mt-3 cursor-pointer rounded-lg border border-line bg-surface px-4 py-1.5 text-xs font-semibold text-navy hover:border-brand hover:text-brand"
              >
                ล้างตัวกรอง
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between text-xs text-ink-muted tabular-nums">
              <span>
                แสดง {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, filteredArticles.length)} จาก {filteredArticles.length} ข่าว
              </span>
              <span>
                หน้า {safePage} / {totalPages}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {paginatedArticles.map((article) => (
                <article
                  key={article.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-transform duration-200 hover:-translate-y-1"
                >
                  {article.imageUrl && !failedImages[article.id] ? (
                    <div className="h-44 w-full overflow-hidden border-b border-line bg-canvas">
                      <img
                        src={article.imageUrl}
                        alt={article.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => markImageFailed(article.id)}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-44 flex-col items-center justify-center gap-2 border-b border-line bg-navy-soft px-5 text-center">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-surface text-brand shadow-sm">
                        <svg
                          viewBox="0 0 24 24"
                          className="h-5 w-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 6h16M4 12h10M4 18h14"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <span className="rounded-md bg-navy px-2.5 py-1 text-xs font-semibold text-white">
                        {article.source}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-md border border-line bg-canvas px-2 py-0.5 font-semibold text-navy">
                        {article.source}
                      </span>
                      <span className="text-ink-muted tabular-nums">
                        {formatDate(article.publishedAt)}
                      </span>
                    </div>

                    <h2 className="text-base font-bold leading-snug text-navy">
                      {article.title}
                    </h2>

                    {article.description && (
                      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-muted">
                        {article.description}
                      </p>
                    )}

                    <div className="mt-5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedArticle(article)}
                        className="cursor-pointer rounded-lg border border-navy bg-surface px-3.5 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
                      >
                        ดูสรุปข่าว
                      </button>
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-hover"
                      >
                        อ่านต้นฉบับ
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="เปลี่ยนหน้าข่าวสาร"
                className="mt-8 flex flex-wrap items-center justify-center gap-2"
              >
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => goToPage(safePage - 1)}
                  aria-label="หน้าก่อนหน้า"
                  className="cursor-pointer rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ก่อนหน้า
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => goToPage(pageNum)}
                    aria-current={pageNum === safePage ? 'page' : undefined}
                    className={`min-w-[36px] cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold tabular-nums transition-colors ${
                      pageNum === safePage
                        ? 'bg-brand text-white'
                        : 'border border-line bg-surface text-ink hover:border-brand hover:text-brand'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => goToPage(safePage + 1)}
                  aria-label="หน้าถัดไป"
                  className="cursor-pointer rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ถัดไป
                </button>
              </nav>
            )}
          </>
        )}

        {/* Accessible Preview Dialog */}
        {selectedArticle && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="news-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setSelectedArticle(null)}
          >
            <div
              className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-surface p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
                <div>
                  <div className="mb-1.5 flex items-center gap-2 text-xs">
                    <span className="rounded-md border border-line bg-canvas px-2 py-0.5 font-semibold text-navy">
                      {selectedArticle.source}
                    </span>
                    <span className="text-ink-muted tabular-nums">
                      {formatDate(selectedArticle.publishedAt)}
                    </span>
                  </div>
                  <h2 id="news-modal-title" className="text-lg font-bold text-navy">
                    {selectedArticle.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  aria-label="ปิดหน้าต่างสรุปข่าว"
                  className="cursor-pointer rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink hover:bg-canvas"
                >
                  ปิด
                </button>
              </div>

              {selectedArticle.imageUrl && !failedImages[selectedArticle.id] && (
                <img
                  src={selectedArticle.imageUrl}
                  alt={selectedArticle.title}
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed(selectedArticle.id)}
                  className="mt-4 max-h-72 w-full rounded-lg border border-line object-cover"
                />
              )}

              <p className="mt-4 text-sm leading-relaxed text-ink">
                {selectedArticle.description || 'ไม่มีข้อความสรุป กดปุ่มด้านล่างเพื่ออ่านฉบับเต็มจากแหล่งข่าวต้นฉบับ'}
              </p>

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  className="cursor-pointer rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-canvas"
                >
                  ปิด
                </button>
                <a
                  href={selectedArticle.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                >
                  อ่านข่าวต้นฉบับ
                </a>
              </div>
            </div>
          </div>
        )}
        </div>
      </main>
    </Layout>
  );
};

export default News;
