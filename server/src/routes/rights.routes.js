import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, matches } from "../lib/util.js";
import { dispatchForEvent } from "../lib/notify.js";

const router = Router();
router.use(authenticate);

const SLA_DAYS = { ACCESS: 30, CORRECTION: 30, ERASURE: 30, NOMINATION: 30, PORTABILITY: 30, REVOKE: 7 };

function logAction(requestId, actor, action, notes) {
  db.prepare(`INSERT INTO rights_actions (id, requestId, actorId, actorName, action, notes, createdAt) VALUES (?,?,?,?,?,?,?)`)
    .run(uuid(), requestId, actor.id ?? "system", actor.username ?? "system", action, notes ?? "", now());
}

router.get("/overdue", requirePermission("RIGHTS:VIEW"), (req, res) => {
  const t = now();
  const rows = db.prepare(`SELECT * FROM rights_requests WHERE slaDeadline < ? AND status NOT IN ('COMPLETED','REJECTED')`).all(t);
  return ok(res, rows);
});

router.get("/search", requirePermission("RIGHTS:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM rights_requests`).all();
  const { type, status, query } = req.query;
  if (type) rows = rows.filter((r) => r.type === type);
  if (status) rows = rows.filter((r) => r.status === status);
  if (query) rows = rows.filter((r) => matches(r.dpName, query) || matches(r.referenceId, query) || matches(r.description, query));
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "createdAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

router.get("/:id", requirePermission("RIGHTS:VIEW"), (req, res) => {
  const r = db.prepare(`SELECT * FROM rights_requests WHERE id = ?`).get(req.params.id);
  if (!r) return fail(res, "Request not found.", 404);
  return ok(res, r);
});

router.get("/:id/actions", requirePermission("RIGHTS:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM rights_actions WHERE requestId = ? ORDER BY createdAt ASC`).all(req.params.id));
});

/** Create a rights request (admin or self-serve portal). */
router.post("/", requirePermission("RIGHTS:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.type || !b.dpName) return fail(res, "type and dpName are required.", 400);
  const id = uuid();
  const t = now();
  const count = db.prepare(`SELECT COUNT(*) c FROM rights_requests`).get().c + 1;
  const ref = `RR-${String(count).padStart(4, "0")}`;
  const slaDeadline = new Date(Date.now() + (SLA_DAYS[b.type] ?? 30) * 86400 * 1000).toISOString();
  db.prepare(`INSERT INTO rights_requests (id, dpId, dpName, type, status, description, referenceId, slaDeadline, channel, createdAt, updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, b.dpId ?? b.dpName, b.dpName, b.type, "SUBMITTED", b.description ?? "", ref, slaDeadline, b.channel ?? "PORTAL", t, t
  );
  logAction(id, req.user, "SUBMITTED", "Request created");
  dispatchForEvent("RIGHTS_REQUEST_RECEIVED", { dpName: b.dpName, referenceId: ref }, { entityType: "RIGHTS", entityId: id });
  audit({ action: "CREATE", entityType: "RIGHTS", entityId: id, module: "RIGHTS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM rights_requests WHERE id = ?`).get(id), 201);
});

router.put("/:id/status", requirePermission("RIGHTS:UPDATE"), (req, res) => {
  const r = db.prepare(`SELECT * FROM rights_requests WHERE id = ?`).get(req.params.id);
  if (!r) return fail(res, "Request not found.", 404);
  const { status, notes } = req.body ?? {};
  if (!status) return fail(res, "status is required.", 400);
  db.prepare(`UPDATE rights_requests SET status=?, updatedAt=? WHERE id=?`).run(status, now(), req.params.id);
  logAction(req.params.id, req.user, status, notes);
  if (status === "COMPLETED") dispatchForEvent("RIGHTS_REQUEST_COMPLETED", { dpName: r.dpName, referenceId: r.referenceId }, { entityType: "RIGHTS", entityId: r.id });
  audit({ action: "STATUS_CHANGE", entityType: "RIGHTS", entityId: req.params.id, module: "RIGHTS", performedBy: req.user.username, ipAddress: req.ip, details: `→ ${status}` });
  return ok(res, db.prepare(`SELECT * FROM rights_requests WHERE id = ?`).get(req.params.id));
});

router.put("/:id/assign", requirePermission("RIGHTS:UPDATE"), (req, res) => {
  const r = db.prepare(`SELECT * FROM rights_requests WHERE id = ?`).get(req.params.id);
  if (!r) return fail(res, "Request not found.", 404);
  const { assigneeId } = req.body ?? {};
  db.prepare(`UPDATE rights_requests SET assignedTo=?, updatedAt=? WHERE id=?`).run(assigneeId ?? null, now(), req.params.id);
  logAction(req.params.id, req.user, "ASSIGNED", `Assigned to ${assigneeId}`);
  audit({ action: "ASSIGN", entityType: "RIGHTS", entityId: req.params.id, module: "RIGHTS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM rights_requests WHERE id = ?`).get(req.params.id));
});

export default router;
