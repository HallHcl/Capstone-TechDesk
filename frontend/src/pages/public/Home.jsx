import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Layout from '../../components/layout/Layout';
import { API_BASE, fetchPublicEbooks, resolveMediaUrl } from '../../services/ebookApi';
import { DEFAULT_SITE_CONTENT, fetchSiteContent } from '../../services/api';

const SERVICE_STYLES = [
  {
    iconBg: 'bg-brand-soft text-brand group-hover:bg-brand group-hover:text-white',
    path: 'M4 6.5A2.5 2.5 0 0 1 6.5 4H12v16H6.5A2.5 2.5 0 0 0 4 22V6.5Zm16 0A2.5 2.5 0 0 0 17.5 4H12v16h5.5a2.5 2.5 0 0 1 2.5 2V6.5Z',
  },
  {
    iconBg: 'bg-navy-soft text-navy group-hover:bg-navy group-hover:text-white',
    path: 'M4 6h16M4 12h10M4 18h14',
  },
  {
    iconBg: 'bg-brand-soft text-brand group-hover:bg-brand group-hover:text-white',
    path: 'M9 12h6M9 16h6M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  },
];

const Home = () => {
  const [siteContent, setSiteContent] = useState(DEFAULT_SITE_CONTENT);
  const [ebooks, setEbooks] = useState([]);
  const [ebooksLoading, setEbooksLoading] = useState(true);
  const [ebooksError, setEbooksError] = useState('');

  const [newsArticles, setNewsArticles] = useState([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState('');
  const [failedNewsImages, setFailedNewsImages] = useState({});

  useEffect(() => {
    let active = true;

    const loadEbooks = async () => {
      try {
        const data = await fetchPublicEbooks();
        if (active) {
          setEbooks(data);
          setEbooksError('');
        }
      } catch (err) {
        if (active) {
          setEbooksError(err.response?.data?.message || 'ไม่สามารถโหลดรายการคู่มือได้');
        }
      } finally {
        if (active) {
          setEbooksLoading(false);
        }
      }
    };

    const loadNews = async () => {
      try {
        const response = await axios.get(`${API_BASE}/api/news`);
        const articles = Array.isArray(response.data?.articles) ? response.data.articles : [];
        if (active) {
          setNewsArticles(articles);
          setNewsError('');
        }
      } catch (err) {
        if (active) {
          setNewsError(err.response?.data?.message || 'ไม่สามารถโหลดข่าวสาร IT ล่าสุดได้');
        }
      } finally {
        if (active) {
          setNewsLoading(false);
        }
      }
    };

    loadEbooks();
    loadNews();
    fetchSiteContent().then((content) => {
      if (active && content) {
        setSiteContent(content);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    return Array.from(new Set(ebooks.map((b) => b.category).filter(Boolean)));
  }, [ebooks]);

  const visibleEbooks = ebooks.slice(0, 3);
  const latestNews = newsArticles.slice(0, 3);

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
      <main>
        {/* Hero */}
        <section className="bg-[linear-gradient(135deg,#d8006c_0%,#fa4786_55%,#ff7aa8_100%)] text-white">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-14">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center rounded-[9999px] bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                {siteContent.hero?.badge}
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                {siteContent.hero?.title}
              </h1>
              <p className="mt-3 max-w-[56ch] text-base leading-relaxed text-white/90">
                {siteContent.hero?.subtitle}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/ebooks"
                  className="inline-flex items-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-navy shadow-sm transition-colors hover:bg-brand-soft"
                >
                  เปิดคลังคู่มือ E-book
                </Link>
                <Link
                  to="/news"
                  className="inline-flex items-center rounded-lg border border-white/40 bg-white/15 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/25"
                >
                  อ่านข่าวสาร IT
                </Link>
                <Link
                  to="/user-dashboard"
                  className="inline-flex items-center rounded-lg border border-white/40 bg-navy/85 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy"
                >
                  แจ้งปัญหา (Ticket)
                </Link>
              </div>
            </div>

            {/* Live Portal Summary Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/20 bg-white/12 p-5 backdrop-blur-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-white/80">
                  {siteContent.hero?.summaryTitle}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-white/15 p-3.5 text-center">
                    <div className="text-2xl font-bold tabular-nums">
                      {ebooksLoading ? '-' : ebooks.length}
                    </div>
                    <div className="mt-1 text-xs text-white/85">คู่มือ E-book</div>
                  </div>
                  <div className="rounded-xl bg-white/15 p-3.5 text-center">
                    <div className="text-2xl font-bold tabular-nums">
                      {ebooksLoading ? '-' : categories.length}
                    </div>
                    <div className="mt-1 text-xs text-white/85">หมวดหมู่</div>
                  </div>
                  <div className="rounded-xl bg-white/15 p-3.5 text-center">
                    <div className="text-2xl font-bold tabular-nums">
                      {newsLoading ? '-' : newsArticles.length}
                    </div>
                    <div className="mt-1 text-xs text-white/85">ข่าวสาร IT</div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/20 pt-3.5 text-xs text-white/90">
                  <span>{siteContent.hero?.hotlineLabel}</span>
                  <a
                    href={`tel:${(siteContent.hero?.hotlinePhone || '').replace(/[^0-9+]/g, '')}`}
                    className="font-bold text-white hover:underline"
                  >
                    {siteContent.hero?.hotlinePhone}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Services Strip */}
        <section className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {(siteContent.quickServices || []).map((svc, idx) => {
              const style = SERVICE_STYLES[idx % SERVICE_STYLES.length];
              return (
                <Link
                  key={`${svc.to}-${idx}`}
                  to={svc.to || '/'}
                  className="group flex items-start gap-4 rounded-xl border border-line bg-surface p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-all hover:border-brand"
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${style.iconBg}`}
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d={style.path} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-navy group-hover:text-brand">{svc.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{svc.description}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* E-Book Knowledge Base */}
        <section className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-navy">
                {siteContent.sections?.ebooksTitle}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">{siteContent.sections?.ebooksSubtitle}</p>
            </div>
            <Link
              to="/ebooks"
              className="inline-flex h-[38px] items-center justify-center rounded-lg border border-navy bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
            >
              ดูทั้งหมด ({ebooks.length})
            </Link>
          </div>

          {ebooksLoading ? (
            <div className="rounded-xl border border-line bg-surface px-6 py-12 text-center text-sm text-ink-muted">
              กำลังโหลดคู่มือ E-book...
            </div>
          ) : ebooksError ? (
            <div className="rounded-xl border border-[#f43f5e]/40 bg-surface px-6 py-10 text-center text-sm text-[#be123c]">
              {ebooksError}
            </div>
          ) : visibleEbooks.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface px-6 py-12 text-center">
              <p className="text-sm text-ink-muted">
                ยังไม่มีคู่มือ E-book ในระบบ (ผู้ดูแลระบบสามารถเพิ่มได้จากหน้าจัดการ E-book)
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {visibleEbooks.map((ebook) => {
                const coverSrc = resolveMediaUrl(ebook.coverImageUrl);
                return (
                  <article
                    key={ebook._id}
                    className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-transform duration-200 hover:-translate-y-1"
                  >
                    {coverSrc ? (
                      <div className="h-44 w-full overflow-hidden border-b border-line bg-canvas">
                        <img
                          src={coverSrc}
                          alt={ebook.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-44 flex-col items-center justify-center gap-2 border-b border-line bg-navy-soft px-6 text-center">
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-surface text-brand shadow-sm">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="h-6 w-6"
                            aria-hidden="true"
                          >
                            <path
                              d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v16H6.5A2.5 2.5 0 0 0 4 22V6.5Zm16 0A2.5 2.5 0 0 0 17.5 4H12v16h5.5a2.5 2.5 0 0 1 2.5 2V6.5Z"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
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
                      <h3 className="text-base font-bold leading-snug text-navy">{ebook.title}</h3>
                      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-muted">
                        {ebook.description || 'เปิดอ่านรายละเอียดและขั้นตอนการใช้งานในเล่ม'}
                      </p>
                      <div className="mt-5">
                        <Link
                          to={`/ebooks/${ebook._id}`}
                          className="inline-flex items-center rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover"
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
        </section>

        {/* Latest IT News Preview */}
        <section className="border-t border-line bg-surface/60">
          <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-navy">
                  {siteContent.sections?.newsTitle}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">{siteContent.sections?.newsSubtitle}</p>
              </div>
              <Link
                to="/news"
                className="inline-flex h-[38px] items-center justify-center rounded-lg border border-brand bg-surface px-4 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-white"
              >
                ดูข่าวสารทั้งหมด
              </Link>
            </div>

            {newsLoading ? (
              <div className="rounded-xl border border-line bg-surface px-6 py-10 text-center text-sm text-ink-muted">
                กำลังโหลดข่าวสาร IT ล่าสุด...
              </div>
            ) : newsError ? (
              <div className="rounded-xl border border-line bg-surface px-6 py-10 text-center text-sm text-ink-muted">
                {newsError}
              </div>
            ) : latestNews.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface px-6 py-10 text-center text-sm text-ink-muted">
                ยังไม่มีข่าวสาร IT ในขณะนี้
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {latestNews.map((article) => (
                  <article
                    key={article.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-transform duration-200 hover:-translate-y-1"
                  >
                    {article.imageUrl && !failedNewsImages[article.id] ? (
                      <div className="h-44 w-full overflow-hidden border-b border-line bg-canvas">
                        <img
                          src={article.imageUrl}
                          alt={article.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedNewsImages((prev) => ({ ...prev, [article.id]: true }))
                          }
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-44 flex-col items-center justify-center gap-2 border-b border-line bg-navy-soft px-5 text-center">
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
                      <h3 className="text-base font-bold leading-snug text-navy">
                        {article.title}
                      </h3>
                      {article.description && (
                        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-muted">
                          {article.description}
                        </p>
                      )}
                      <div className="mt-4">
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center rounded-lg border border-navy bg-surface px-3.5 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
                        >
                          อ่านข่าวต้นฉบับ
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="desktopFooter" className="mt-auto bg-[#fa4786] text-white">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
          <div className="grid grid-cols-1 gap-8 border-b border-white/20 pb-8 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-white">{siteContent.footer?.servicesTitle}</h3>
              <ul className="mt-3 space-y-2 text-xs text-white/85">
                <li><Link to="/ebooks" className="hover:text-white hover:underline">คลังคู่มือ E-book ทั้งหมด</Link></li>
                <li><Link to="/news" className="hover:text-white hover:underline">ข่าวสาร IT และเทคโนโลยี</Link></li>
                <li><Link to="/user-dashboard" className="hover:text-white hover:underline">แจ้งปัญหา IT (Ticket)</Link></li>
                <li><Link to="/login" className="hover:text-white hover:underline">เข้าสู่ระบบสำหรับพนักงาน / ผู้ดูแล</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">{siteContent.footer?.contactTitle}</h3>
              <div className="mt-3 space-y-1 text-xs leading-relaxed text-white/85">
                <p className="font-medium text-white">{siteContent.footer?.contactOrg}</p>
                <p>{siteContent.footer?.contactDesc}</p>
                <p>{siteContent.footer?.contactHours}</p>
                <p>
                  {siteContent.footer?.hotlineLabel}{' '}
                  <a
                    href={`tel:${(siteContent.footer?.hotlinePhone || '').replace(/[^0-9+]/g, '')}`}
                    className="font-medium text-white hover:underline"
                  >
                    {siteContent.footer?.hotlinePhone}
                  </a>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-3 text-xs text-white/80 sm:flex-row">
            <p>{siteContent.footer?.copyrightLeft}</p>
            <p>{siteContent.footer?.copyrightRight}</p>
          </div>
        </div>
      </footer>
    </Layout>
  );
};

export default Home;
