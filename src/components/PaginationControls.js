'use client';

export default function PaginationControls({
  pagination,
  onPageChange,
  onLimitChange,
  limitOptions = [4, 8, 12, 24],
  itemLabel = 'items',
}) {
  if (!pagination) return null;
  const { page, limit, total, totalPages, hasPrev, hasNext, startIndex, endIndex } = pagination;
  if (total === 0) return null;

  // Build compact page number list (always shows first, last, current ± 1)
  const pages = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-luxury-border/70 text-xs">
      <div className="flex flex-wrap items-center gap-3 text-luxury-muted tabular-nums">
        <span>
          Showing <strong className="text-luxury-ivory">{startIndex}–{endIndex}</strong> of{' '}
          <strong className="text-luxury-ivory">{total}</strong> {itemLabel}
        </span>

        {onLimitChange && (
          <label className="inline-flex items-center gap-1.5">
            <span>Per page</span>
            <select
              aria-label={`Number of ${itemLabel} per page`}
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="min-h-8 px-2 bg-luxury-card border border-[#b89f78] text-xs text-luxury-ivory rounded-sm"
            >
              {limitOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <nav aria-label={`${itemLabel} pagination`} className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => onPageChange(page - 1)}
            className="min-h-9 px-3 border border-[#b89f78] rounded-sm text-luxury-ivory hover:border-gold-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Previous
          </button>

          {pages.map((entry, idx) =>
            entry === '...' ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-luxury-muted" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                aria-current={entry === page ? 'page' : undefined}
                onClick={() => onPageChange(entry)}
                className={`min-w-9 min-h-9 px-2.5 border rounded-sm tabular-nums cursor-pointer ${
                  entry === page
                    ? 'bg-gold-500 text-[#1d1610] border-gold-400 font-semibold'
                    : 'border-[#b89f78] text-luxury-muted hover:text-luxury-ivory hover:border-gold-400'
                }`}
              >
                {entry}
              </button>
            )
          )}

          <button
            type="button"
            disabled={!hasNext}
            onClick={() => onPageChange(page + 1)}
            className="min-h-9 px-3 border border-[#b89f78] rounded-sm text-luxury-ivory hover:border-gold-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
