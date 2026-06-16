import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { verifyChain } from "../lib/audit.js";
import { pageParams, paginate, matches } from "../lib/util.js";

const router = Router();
router.use(authenticate);

/** Map a stored audit row to the frontend's AuditLogEntry shape. */
function toEntry(r) {
  return {
    id: r.id, action: r.action, entityType: r.entityType, entityId: r.entityId,
    performedBy: r.performedBy, performedAt: r.performedAt, ipAddress: r.ipAddress,
    details: r.details, module: r.module, hash: r.hash,
  };
}

router.get("/verify", requirePermission("AUDIT:VIEW"), (req, res) => {
  return ok(res, verifyChain());
});

router.get("/search", requirePermission("AUDIT:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM audit_log`).all();
  const { action, entityType, module, performedBy, from, to, query } = req.query;
  if (action) rows = rows.filter((r) => r.action === action);
  if (entityType) rows = rows.filter((r) => r.entityType === entityType);
  if (module) rows = rows.filter((r) => r.module === module);
  if (performedBy) rows = rows.filter((r) => matches(r.performedBy, performedBy));
  if (from) rows = rows.filter((r) => r.performedAt >= from);
  if (to) rows = rows.filter((r) => r.performedAt <= to);
  if (query) rows = rows.filter((r) => matches(r.action, query) || matches(r.entityType, query) || matches(r.performedBy, query) || matches(r.details, query));
  const { slice, total } = paginate(rows.map(toEntry), { ...pp, sort: pp.sort ?? "performedAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

router.get("/export", requirePermission("AUDIT:EXPORT"), (req, res) => {
  // Build a CSV data URL so the frontend's "download" link works without a file server.
  const rows = db.prepare(`SELECT * FROM audit_log ORDER BY performedAt DESC`).all();
  const header = "id,action,entityType,entityId,module,performedBy,ipAddress,performedAt,hash";
  const lines = rows.map((r) => [r.id, r.action, r.entityType, r.entityId, r.module, r.performedBy, r.ipAddress, r.performedAt, r.hash].map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
  const csv = [header, ...lines].join("\n");
  const url = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
  return ok(res, { url });
});

router.get("/:id", requirePermission("AUDIT:VIEW"), (req, res) => {
  const r = db.prepare(`SELECT * FROM audit_log WHERE id = ?`).get(req.params.id);
  if (!r) return fail(res, "Audit entry not found.", 404);
  return ok(res, toEntry(r));
});

export default router;
