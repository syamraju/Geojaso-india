/** Standard ApiResponse envelope used by the frontend's apiClient. */
export function ok(res, data, status = 200) {
  return res.status(status).json({
    success: true,
    data: data ?? null,
    error: null,
    timestamp: new Date().toISOString(),
  });
}

export function fail(res, error, status = 400) {
  return res.status(status).json({
    success: false,
    data: null,
    error,
    timestamp: new Date().toISOString(),
  });
}

export function noContent(res) {
  return res.status(204).end();
}

/**
 * Paginated envelope. The frontend client.ts detects this shape via the
 * top-level totalElements/totalPages + Array `data`, and re-wraps it into a
 * PageResponse<T>. So we MUST keep these fields at the top level.
 */
export function page(res, content, totalElements, pageNum, size) {
  const totalPages = size > 0 ? Math.ceil(totalElements / size) : 0;
  return res.status(200).json({
    success: true,
    data: content,
    totalElements,
    totalPages,
    page: pageNum,
    size,
    error: null,
    timestamp: new Date().toISOString(),
  });
}
