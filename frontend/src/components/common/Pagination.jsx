import React from 'react';

function buildPageRange(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages = new Set([1, total, current, current - 1, current + 1]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);

  const result = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('...');
    }
    result.push(sorted[i]);
  }
  return result;
}

const Pagination = ({ currentPage, totalItems, pageSize, onPageChange, label = 'เปลี่ยนหน้า' }) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);
  const pages = buildPageRange(safePage, totalPages);

  return (
    <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-line pt-4 sm:flex-row">
      <p className="text-xs text-ink-muted tabular-nums">
        แสดง {start}–{end} จาก {totalItems} รายการ (หน้า {safePage}/{totalPages})
      </p>

      <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="หน้าก่อนหน้า"
          className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40"
        >
          ก่อนหน้า
        </button>

        {pages.map((item, idx) =>
          item === '...' ? (
            <span key={`dots-${idx}`} className="px-1.5 text-xs text-ink-muted">
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === safePage ? 'page' : undefined}
              className={`min-w-[32px] cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                item === safePage
                  ? 'bg-brand text-white'
                  : 'border border-line bg-surface text-ink hover:border-brand hover:text-brand'
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="หน้าถัดไป"
          className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40"
        >
          ถัดไป
        </button>
      </nav>
    </div>
  );
};

export default Pagination;
