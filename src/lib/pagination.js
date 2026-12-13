export function paginateArray(items = [], page = 1, limit = 12) {
  const safeLimit = Math.max(1, Math.floor(Number(limit) || 12));
  const total = Array.isArray(items) ? items.length : 0;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const rawPage = Math.floor(Number(page) || 1);
  const safePage = Math.min(Math.max(1, rawPage), totalPages);
  const start = (safePage - 1) * safeLimit;
  const sliced = Array.isArray(items) ? items.slice(start, start + safeLimit) : [];

  return {
    items: sliced,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages,
      startIndex: total === 0 ? 0 : start + 1,
      endIndex: start + sliced.length,
    },
  };
}

export function parsePaginationParams(requestUrl, { defaultLimit = 12, maxLimit = 100 } = {}) {
  try {
    const params = new URL(requestUrl).searchParams;
    const hasPage = params.has('page');
    const hasLimit = params.has('limit');
    if (!hasPage && !hasLimit) {
      return { enabled: false, page: 1, limit: defaultLimit };
    }
    const rawPage = Number(params.get('page'));
    const rawLimit = Number(params.get('limit'));
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(maxLimit, Math.floor(rawLimit))
        : defaultLimit;
    return { enabled: true, page, limit };
  } catch {
    return { enabled: false, page: 1, limit: defaultLimit };
  }
}
