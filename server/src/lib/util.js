import crypto from "crypto";

export function uuid() {
  return crypto.randomUUID();
}

export function now() {
  return new Date().toISOString();
}

/** Parse pagination params with safe defaults matching the frontend (page 0, size 20). */
export function pageParams(query) {
  const pageNum = Math.max(0, parseInt(query.page ?? "0", 10) || 0);
  const size = Math.min(500, Math.max(1, parseInt(query.size ?? "20", 10) || 20));
  const direction = (query.direction ?? "DESC").toUpperCase() === "ASC" ? "ASC" : "DESC";
  const sort = typeof query.sort === "string" && query.sort ? query.sort : null;
  return { pageNum, size, direction, sort };
}

/** Apply in-memory sort + slice. Keeps route code uniform across modules. */
export function paginate(rows, { pageNum, size, sort, direction }) {
  let out = rows;
  if (sort) {
    out = [...rows].sort((a, b) => {
      const av = a[sort];
      const bv = b[sort];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (av < bv) return direction === "ASC" ? -1 : 1;
      if (av > bv) return direction === "ASC" ? 1 : -1;
      return 0;
    });
  }
  const start = pageNum * size;
  return { slice: out.slice(start, start + size), total: out.length };
}

export function toBool(v) {
  return v ? 1 : 0;
}

/** JSON helpers for TEXT columns that hold serialized objects/arrays. */
export function parseJson(v, fallback) {
  if (v == null) return fallback;
  try {
    return JSON.parse(v);
  } catch {
    return fallback;
  }
}

export function stringify(v) {
  return v == null ? null : JSON.stringify(v);
}

/** Case-insensitive substring match used by list filters. */
export function matches(haystack, query) {
  if (!query) return true;
  return String(haystack ?? "").toLowerCase().includes(String(query).toLowerCase());
}
