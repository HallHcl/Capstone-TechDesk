import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import HTMLFlipBook from 'react-pageflip';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import LayoutComponent from '../layout/Layout';

const isValidImageSrc = (src) =>
  typeof src === 'string' &&
  (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('/'));

const ManualFlipbookReader = ({
  title,
  subtitle = 'คลิกมุมหน้าหนังสือหรือใช้ปุ่มด้านบนเพื่อพลิกหน้า',
  pages,
  pdfFileName = 'Manual.pdf',
  showCover = false,
  enablePdf = true,
  backTo = '/',
  backLabel = 'กลับหน้าหลัก',
}) => {
  const flipbookRef = useRef(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [showToc, setShowToc] = useState(true);
  const [tocQuery, setTocQuery] = useState('');
  const [downloading, setDownloading] = useState(false);

  const filteredToc = pages
    .map((page, index) => ({
      index,
      title: page.title || `หน้า ${index + 1}`,
    }))
    .filter((item) => item.title.toLowerCase().includes(tocQuery.toLowerCase()));

  const turnToPage = (pageIndex) => {
    const book = flipbookRef.current?.pageFlip?.();
    if (book) {
      book.turnToPage(pageIndex);
      setCurrentPage(pageIndex);
    }
  };

  const handlePrev = () => {
    const book = flipbookRef.current?.pageFlip?.();
    if (book) {
      book.flipPrev();
    }
  };

  const handleNext = () => {
    const book = flipbookRef.current?.pageFlip?.();
    if (book) {
      book.flipNext();
    }
  };

  const downloadPDF = async () => {
    const book = flipbookRef.current?.pageFlip?.();
    if (!book || downloading) {
      return;
    }

    setDownloading(true);
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const originalPage = currentPage;

      for (let i = 0; i < pages.length; i++) {
        book.turnToPage(i);
        await new Promise((r) => setTimeout(r, 150));

        const page = book.getPage(i);
        if (!page?.element) {
          continue;
        }

        const canvas = await html2canvas(page.element, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
        });

        const imgData = canvas.toDataURL('image/png');
        const imgWidth = 210;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;

        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      }

      pdf.save(pdfFileName);
      book.turnToPage(originalPage);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <LayoutComponent>
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {/* Top Reader Toolbar */}
        <div className="mb-5 flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface px-5 py-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center">
          <div>
            <Link
              to={backTo}
              className="text-xs font-semibold text-[#ff007e] transition-colors hover:underline"
            >
              ← {backLabel}
            </Link>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-navy sm:text-2xl">{title}</h1>
            <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-navy-soft px-3 py-1.5 text-xs font-semibold text-navy tabular-nums">
              หน้า {currentPage + 1} / {pages.length}
            </span>

            <div className="inline-flex overflow-hidden rounded-lg border border-line bg-surface">
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentPage <= 0}
                className="cursor-pointer border-r border-line px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← ก่อนหน้า
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={currentPage >= pages.length - 1}
                className="cursor-pointer px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"
              >
                ถัดไป →
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowToc((prev) => !prev)}
              className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-[#ff007e] hover:text-[#ff007e]"
            >
              {showToc ? 'ซ่อนสารบัญ' : 'แสดงสารบัญ'}
            </button>

            {enablePdf && (
              <button
                type="button"
                onClick={downloadPDF}
                disabled={downloading}
                className="cursor-pointer rounded-lg bg-[#322B7D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4f42b5] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {downloading ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}
              </button>
            )}
          </div>
        </div>

        {/* Reader Body: Collapsible TOC + Flipbook Stage */}
        <div className="flex flex-col items-start gap-5 lg:flex-row">
          {showToc && (
            <aside className="w-full rounded-xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)] lg:sticky lg:top-24 lg:w-[280px] lg:shrink-0">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy">สารบัญ</h2>
                <span className="text-xs font-medium text-ink-muted">{pages.length} หน้า</span>
              </div>

              <input
                type="text"
                value={tocQuery}
                onChange={(e) => setTocQuery(e.target.value)}
                placeholder="ค้นหาหัวข้อ..."
                className="mb-3 w-full rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs text-ink outline-none transition-colors focus:border-[#ff007e] focus:bg-surface"
              />

              <ul className="max-h-[480px] space-y-1 overflow-y-auto pr-1">
                {filteredToc.map((item) => {
                  const isActive = item.index === currentPage;
                  return (
                    <li key={item.index}>
                      <button
                        type="button"
                        onClick={() => turnToPage(item.index)}
                        className={`w-full cursor-pointer rounded-lg border-l-[3px] px-3 py-2 text-left text-xs leading-snug transition-colors ${
                          isActive
                            ? 'border-[#ff007e] bg-[#fdf2f8] font-semibold text-[#d8006c]'
                            : 'border-transparent text-ink hover:bg-canvas hover:text-navy'
                        }`}
                      >
                        {item.title}
                      </button>
                    </li>
                  );
                })}
                {filteredToc.length === 0 && (
                  <li className="py-4 text-center text-xs text-ink-muted">ไม่พบหัวข้อที่ค้นหา</li>
                )}
              </ul>
            </aside>
          )}

          {/* Flipbook Stage */}
          <section className="w-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-line bg-[#e9edf5] p-4 shadow-inner sm:p-6">
            <div className="mx-auto w-full max-w-[1160px]">
              <HTMLFlipBook
                key={showToc ? 'toc-open' : 'toc-closed'}
                width={520}
                height={660}
                size="stretch"
                minWidth={280}
                maxWidth={680}
                minHeight={440}
                maxHeight={760}
                drawShadow={true}
                maxShadowOpacity={0.35}
                showCover={showCover}
                showPageCorners={true}
                usePortrait={true}
                mobileScrollSupport={true}
                startPage={currentPage}
                renderOnlyPageLengthChange={true}
                onFlip={(e) => setCurrentPage(e.data)}
                ref={flipbookRef}
              >
                {pages.map((page, index) => (
                  <div
                    key={index}
                    className={`border border-line/80 shadow-[inset_0_0_24px_rgba(15,23,42,0.03)] ${
                      page.isCover
                        ? 'bg-[linear-gradient(to_right,#2193b0,#6dd5ed)] text-center text-white'
                        : 'bg-surface text-ink'
                    }`}
                  >
                    <div className="h-full overflow-y-auto p-6 text-sm leading-relaxed [&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:font-semibold [&_h4]:mt-3 [&_h4]:mb-1 [&_h4]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                      <div className="mb-3 flex items-center justify-between border-b border-current/10 pb-2">
                        <span
                          className={`text-[11px] font-semibold ${
                            page.isCover ? 'text-white/85' : 'text-ink-muted'
                          }`}
                        >
                          หน้า {index + 1} / {pages.length}
                        </span>
                      </div>

                      {page.title && (
                        <h2
                          className={`mb-4 text-base font-bold ${
                            page.isCover ? 'text-center text-white' : 'text-navy'
                          }`}
                        >
                          {page.title}
                        </h2>
                      )}

                      <div className={page.isCover ? '' : 'text-left'}>{page.content}</div>

                      {isValidImageSrc(page.imageSrc) && (
                        <img
                          src={page.imageSrc}
                          alt={`Page ${index + 1}`}
                          className="mt-4 block h-auto max-w-full rounded-lg border border-line"
                        />
                      )}
                    </div>
                  </div>
                ))}
              </HTMLFlipBook>
            </div>
          </section>
        </div>
      </main>
    </LayoutComponent>
  );
};

export default ManualFlipbookReader;
