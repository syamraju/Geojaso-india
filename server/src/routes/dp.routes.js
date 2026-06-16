import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page, noContent } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, matches } from "../lib/util.js";

const router = Router();
router.use(authenticate);

function toDp(d) {
  return {
    id: d.id, ucicId: d.ucicId, name: d.name, email: d.email, phone: d.phone,
    dateOfBirth: d.dateOfBirth, isMinor: !!d.isMinor, guardianName: d.guardianName,
    guardianRelation: d.guardianRelation, guardianPhone: d.guardianPhone,
    accessibilityNeeds: d.accessibilityNeeds, preferredLanguage: d.preferredLanguage,
    active: !!d.active, createdAt: d.createdAt, updatedAt: d.updatedAt,
  };
}

router.get("/search", requirePermission("CONSENT:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM data_principals`).all();
  if (req.query.query) rows = rows.filter((r) => matches(r.name, req.query.query) || matches(r.ucicId, req.query.query) || matches(r.email, req.query.query));
  const { slice, total } = paginate(rows.map(toDp), { ...pp, sort: pp.sort ?? "createdAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

router.get("/ucic/:ucicId", requirePermission("CONSENT:VIEW"), (req, res) => {
  const d = db.prepare(`SELECT * FROM data_principals WHERE ucicId = ?`).get(req.params.ucicId);
  if (!d) return fail(res, "Data principal not found.", 404);
  return ok(res, toDp(d));
});

router.get("/:id", requirePermission("CONSENT:VIEW"), (req, res) => {
  const d = db.prepare(`SELECT * FROM data_principals WHERE id = ?`).get(req.params.id);
  if (!d) return fail(res, "Data principal not found.", 404);
  return ok(res, toDp(d));
});

/* ===== Nominees (DPDP §14 right to nominate) ===== */
router.get("/:id/nominees", requirePermission("RIGHTS:VIEW"), (req, res) => {
  const rows = db.prepare(`SELECT * FROM nominees WHERE dpId = ?`).all(req.params.id)
    .map((n) => ({ ...n, canAccess: !!n.canAccess, canWithdraw: !!n.canWithdraw, canErase: !!n.canErase }));
  return ok(res, rows);
});

router.post("/:id/nominees", requirePermission("RIGHTS:CREATE"), (req, res) => {
  const dp = db.prepare(`SELECT * FROM data_principals WHERE id = ?`).get(req.params.id);
  if (!dp) return fail(res, "Data principal not found.", 404);
  const b = req.body ?? {};
  if (!b.nomineeName || !b.nomineeRelation) return fail(res, "nomineeName and nomineeRelation are required.", 400);
  const id = uuid();
  const t = now();
  db.prepare(`INSERT INTO nominees (id, dpId, dpName, nomineeName, nomineeRelation, nomineePhone, nomineeEmail, canAccess, canWithdraw, canErase, status, createdAt, updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, dp.id, dp.name, b.nomineeName, b.nomineeRelation, b.nomineePhone ?? null, b.nomineeEmail ?? null,
    b.canAccess === false ? 0 : 1, b.canWithdraw ? 1 : 0, b.canErase ? 1 : 0, "ACTIVE", t, t
  );
  audit({ action: "CREATE", entityType: "NOMINEE", entityId: id, module: "RIGHTS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM nominees WHERE id = ?`).get(id), 201);
});

router.put("/nominees/:nomineeId", requirePermission("RIGHTS:UPDATE"), (req, res) => {
  const n = db.prepare(`SELECT * FROM nominees WHERE id = ?`).get(req.params.nomineeId);
  if (!n) return fail(res, "Nominee not found.", 404);
  const b = req.body ?? {};
  db.prepare(`UPDATE nominees SET nomineeName=?, nomineeRelation=?, nomineePhone=?, nomineeEmail=?, canAccess=?, canWithdraw=?, canErase=?, status=?, updatedAt=? WHERE id=?`).run(
    b.nomineeName ?? n.nomineeName, b.nomineeRelation ?? n.nomineeRelation, b.nomineePhone ?? n.nomineePhone, b.nomineeEmail ?? n.nomineeEmail,
    b.canAccess === undefined ? n.canAccess : (b.canAccess ? 1 : 0),
    b.canWithdraw === undefined ? n.canWithdraw : (b.canWithdraw ? 1 : 0),
    b.canErase === undefined ? n.canErase : (b.canErase ? 1 : 0),
    b.status ?? n.status, now(), req.params.nomineeId
  );
  audit({ action: "UPDATE", entityType: "NOMINEE", entityId: req.params.nomineeId, module: "RIGHTS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM nominees WHERE id = ?`).get(req.params.nomineeId));
});

router.delete("/nominees/:nomineeId", requirePermission("RIGHTS:DELETE"), (req, res) => {
  if (!db.prepare(`SELECT 1 FROM nominees WHERE id = ?`).get(req.params.nomineeId)) return fail(res, "Nominee not found.", 404);
  db.prepare(`DELETE FROM nominees WHERE id = ?`).run(req.params.nomineeId);
  audit({ action: "DELETE", entityType: "NOMINEE", entityId: req.params.nomineeId, module: "RIGHTS", performedBy: req.user.username, ipAddress: req.ip });
  return noContent(res);
});

export default router;
