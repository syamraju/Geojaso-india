import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate } from "../lib/util.js";
import { render } from "../lib/notify.js";

const router = Router();
router.use(authenticate);

function hydrate(t) {
  return { ...t, active: !!t.active };
}

router.get("/templates", requirePermission("SETTINGS:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  const rows = db.prepare(`SELECT * FROM notification_templates`).all().map(hydrate);
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "createdAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

router.get("/templates/:id", requirePermission("SETTINGS:VIEW"), (req, res) => {
  const t = db.prepare(`SELECT * FROM notification_templates WHERE id = ?`).get(req.params.id);
  if (!t) return fail(res, "Template not found.", 404);
  return ok(res, hydrate(t));
});

router.post("/templates", requirePermission("SETTINGS:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.eventType || !b.channel) return fail(res, "eventType and channel are required.", 400);
  const id = uuid();
  const t = now();
  db.prepare(`INSERT INTO notification_templates (id, eventType, channel, language, subject, body, active, priority, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(id, b.eventType, b.channel, b.language ?? "en", b.subject ?? "", b.body ?? "", 1, b.priority ?? "MEDIUM", t, t);
  audit({ action: "CREATE", entityType: "NOTIFICATION_TEMPLATE", entityId: id, module: "SETTINGS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM notification_templates WHERE id = ?`).get(id)), 201);
});

router.put("/templates/:id", requirePermission("SETTINGS:UPDATE"), (req, res) => {
  const t = db.prepare(`SELECT * FROM notification_templates WHERE id = ?`).get(req.params.id);
  if (!t) return fail(res, "Template not found.", 404);
  const b = req.body ?? {};
  db.prepare(`UPDATE notification_templates SET subject=?, body=?, active=?, priority=?, updatedAt=? WHERE id=?`).run(
    b.subject ?? t.subject, b.body ?? t.body,
    b.active === undefined ? t.active : (b.active ? 1 : 0), b.priority ?? t.priority, now(), req.params.id
  );
  audit({ action: "UPDATE", entityType: "NOTIFICATION_TEMPLATE", entityId: req.params.id, module: "SETTINGS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM notification_templates WHERE id = ?`).get(req.params.id)));
});

router.post("/templates/:id/preview", requirePermission("SETTINGS:VIEW"), (req, res) => {
  const t = db.prepare(`SELECT * FROM notification_templates WHERE id = ?`).get(req.params.id);
  if (!t) return fail(res, "Template not found.", 404);
  return ok(res, render(t.body, req.body ?? {}));
});

/** Dispatched notifications log (proof of delivery for the orchestration flow). */
router.get("/dispatches", requirePermission("SETTINGS:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  const rows = db.prepare(`SELECT * FROM notification_dispatches`).all();
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "createdAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

export default router;
