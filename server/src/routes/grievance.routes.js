import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, matches } from "../lib/util.js";
import { dispatchForEvent } from "../lib/notify.js";

const router = Router();
router.use(authenticate);

router.get("/overdue", requirePermission("GRIEVANCE:VIEW"), (req, res) => {
  const rows = db.prepare(`SELECT * FROM grievances WHERE slaDeadline < ? AND status NOT IN ('RESOLVED','CLOSED')`).all(now());
  return ok(res, rows);
});

router.get("/search", requirePermission("GRIEVANCE:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM grievances`).all();
  const { status, priority, category, query } = req.query;
  if (status) rows = rows.filter((r) => r.status === status);
  if (priority) rows = rows.filter((r) => r.priority === priority);
  if (category) rows = rows.filter((r) => r.category === category);
  if (query) rows = rows.filter((r) => matches(r.dpName, query) || matches(r.ticketId, query) || matches(r.description, query));
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "createdAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

router.get("/:id", requirePermission("GRIEVANCE:VIEW"), (req, res) => {
  const g = db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(req.params.id);
  if (!g) return fail(res, "Grievance not found.", 404);
  return ok(res, g);
});

router.get("/:id/messages", requirePermission("GRIEVANCE:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM grievance_messages WHERE grievanceId = ? ORDER BY createdAt ASC`).all(req.params.id));
});

router.post("/:id/messages", requirePermission("GRIEVANCE:UPDATE"), (req, res) => {
  const g = db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(req.params.id);
  if (!g) return fail(res, "Grievance not found.", 404);
  const { content } = req.body ?? {};
  if (!content) return fail(res, "content is required.", 400);
  const id = uuid();
  db.prepare(`INSERT INTO grievance_messages (id, grievanceId, senderRole, senderName, content, createdAt) VALUES (?,?,?,?,?,?)`)
    .run(id, req.params.id, "OFFICER", req.user.username, content, now());
  audit({ action: "MESSAGE", entityType: "GRIEVANCE", entityId: req.params.id, module: "GRIEVANCE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM grievance_messages WHERE id = ?`).get(id), 201);
});

router.post("/", requirePermission("GRIEVANCE:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.dpName || !b.description) return fail(res, "dpName and description are required.", 400);
  const id = uuid();
  const t = now();
  const count = db.prepare(`SELECT COUNT(*) c FROM grievances`).get().c + 1;
  const ticketId = `GRV-${String(count).padStart(4, "0")}`;
  const slaDeadline = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
  db.prepare(`INSERT INTO grievances (id, dpId, dpName, category, description, status, priority, ticketId, slaDeadline, createdAt, updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, b.dpId ?? b.dpName, b.dpName, b.category ?? "General", b.description, "OPEN", b.priority ?? "MEDIUM", ticketId, slaDeadline, t, t
  );
  dispatchForEvent("GRIEVANCE_RECEIVED", { dpName: b.dpName, ticketId }, { entityType: "GRIEVANCE", entityId: id });
  audit({ action: "CREATE", entityType: "GRIEVANCE", entityId: id, module: "GRIEVANCE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(id), 201);
});

router.put("/:id/status", requirePermission("GRIEVANCE:UPDATE"), (req, res) => {
  const g = db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(req.params.id);
  if (!g) return fail(res, "Grievance not found.", 404);
  const { status, notes } = req.body ?? {};
  if (!status) return fail(res, "status is required.", 400);
  db.prepare(`UPDATE grievances SET status=?, updatedAt=? WHERE id=?`).run(status, now(), req.params.id);
  if (notes) db.prepare(`INSERT INTO grievance_messages (id, grievanceId, senderRole, senderName, content, createdAt) VALUES (?,?,?,?,?,?)`)
    .run(uuid(), req.params.id, "OFFICER", req.user.username, `[Status → ${status}] ${notes}`, now());
  if (status === "RESOLVED" || status === "CLOSED") dispatchForEvent("GRIEVANCE_RESOLVED", { dpName: g.dpName, ticketId: g.ticketId }, { entityType: "GRIEVANCE", entityId: g.id });
  audit({ action: "STATUS_CHANGE", entityType: "GRIEVANCE", entityId: req.params.id, module: "GRIEVANCE", performedBy: req.user.username, ipAddress: req.ip, details: `→ ${status}` });
  return ok(res, db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(req.params.id));
});

router.put("/:id/assign", requirePermission("GRIEVANCE:UPDATE"), (req, res) => {
  const g = db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(req.params.id);
  if (!g) return fail(res, "Grievance not found.", 404);
  db.prepare(`UPDATE grievances SET assignedTo=?, updatedAt=? WHERE id=?`).run(req.body?.assigneeId ?? null, now(), req.params.id);
  audit({ action: "ASSIGN", entityType: "GRIEVANCE", entityId: req.params.id, module: "GRIEVANCE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(req.params.id));
});

export default router;
