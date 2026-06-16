import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page, noContent } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, parseJson, stringify } from "../lib/util.js";

function hydrate(n) {
  if (!n) return n;
  return {
    ...n,
    isActive: !!n.isActive,
    isTemplate: undefined,
    productCode: n.productType,
    journeyCode: n.journeyType,
    brandingConfig: n.brandingConfig,
    purposeConfig: n.purposeConfig,
    fieldsConfig: n.fieldsConfig,
  };
}

function buildNotice(body, isTemplate) {
  const t = now();
  const id = uuid();
  const branding = body.brandingConfig ? (typeof body.brandingConfig === "string" ? body.brandingConfig : JSON.stringify(body.brandingConfig)) : null;
  return {
    id, code: body.code, title: body.title ?? "", content: body.content ?? "",
    language: body.language ?? "en", version: 1, isActive: 1, isTemplate: isTemplate ? 1 : 0,
    status: "DRAFT", productType: body.productCode ?? null, journeyType: body.journeyCode ?? null,
    brandingConfig: branding, purposeConfig: body.purposeConfig ?? null, fieldsConfig: body.fieldsConfig ?? null,
    coverImageUrl: body.coverImageUrl ?? null, publishedAt: null, approvedBy: null, approvedAt: null,
    createdBy: "admin", updatedBy: "admin", createdAt: t, updatedAt: t,
  };
}

function insertNotice(n) {
  db.prepare(`INSERT INTO notices (id, code, title, content, language, version, isActive, isTemplate, status, productType, journeyType, brandingConfig, purposeConfig, fieldsConfig, coverImageUrl, publishedAt, approvedBy, approvedAt, createdBy, updatedBy, createdAt, updatedAt)
    VALUES (@id,@code,@title,@content,@language,@version,@isActive,@isTemplate,@status,@productType,@journeyType,@brandingConfig,@purposeConfig,@fieldsConfig,@coverImageUrl,@publishedAt,@approvedBy,@approvedAt,@createdBy,@updatedBy,@createdAt,@updatedAt)`).run(n);
}

/* ===== Notices ===== */
const router = Router();
router.use(authenticate);

router.get("/", requirePermission("NOTICE:VIEW"), (req, res) => {
  const rows = db.prepare(`SELECT * FROM notices WHERE isTemplate = 0`).all().map(hydrate);
  return ok(res, rows);
});

router.get("/:id", requirePermission("NOTICE:VIEW"), (req, res) => {
  const n = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id);
  if (!n) return fail(res, "Notice not found.", 404);
  return ok(res, hydrate(n));
});

router.post("/", requirePermission("NOTICE:CREATE"), (req, res) => {
  if (!req.body?.code) return fail(res, "Notice code is required.", 400);
  if (db.prepare(`SELECT 1 FROM notices WHERE code = ? AND isTemplate = 0`).get(req.body.code)) return fail(res, `Notice code "${req.body.code}" already exists.`, 409);
  const n = buildNotice(req.body, false);
  insertNotice(n);
  audit({ action: "CREATE", entityType: "NOTICE", entityId: n.id, module: "NOTICE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM notices WHERE id = ?`).get(n.id)), 201);
});

router.put("/:id", requirePermission("NOTICE:UPDATE"), (req, res) => {
  const n = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id);
  if (!n) return fail(res, "Notice not found.", 404);
  const b = req.body ?? {};
  const branding = b.brandingConfig ? (typeof b.brandingConfig === "string" ? b.brandingConfig : JSON.stringify(b.brandingConfig)) : n.brandingConfig;
  // Editing published content bumps the version (version control for audits).
  const bumpVersion = b.content && b.content !== n.content ? n.version + 1 : n.version;
  db.prepare(`UPDATE notices SET title=?, content=?, language=?, productType=?, journeyType=?, brandingConfig=?, purposeConfig=?, fieldsConfig=?, coverImageUrl=?, version=?, updatedBy=?, updatedAt=? WHERE id=?`).run(
    b.title ?? n.title, b.content ?? n.content, b.language ?? n.language,
    b.productCode ?? n.productType, b.journeyCode ?? n.journeyType, branding,
    b.purposeConfig ?? n.purposeConfig, b.fieldsConfig ?? n.fieldsConfig, b.coverImageUrl ?? n.coverImageUrl,
    bumpVersion, "admin", now(), req.params.id
  );
  audit({ action: "UPDATE", entityType: "NOTICE", entityId: req.params.id, module: "NOTICE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id)));
});

router.post("/:id/approve", requirePermission("NOTICE:UPDATE"), (req, res) => {
  const n = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id);
  if (!n) return fail(res, "Notice not found.", 404);
  db.prepare(`UPDATE notices SET status='APPROVED', approvedBy='admin', approvedAt=?, updatedAt=? WHERE id=?`).run(now(), now(), req.params.id);
  audit({ action: "APPROVE", entityType: "NOTICE", entityId: req.params.id, module: "NOTICE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id)));
});

router.post("/:id/publish", requirePermission("NOTICE:UPDATE"), (req, res) => {
  const n = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id);
  if (!n) return fail(res, "Notice not found.", 404);
  db.prepare(`UPDATE notices SET status='PUBLISHED', publishedAt=?, updatedAt=? WHERE id=?`).run(now(), now(), req.params.id);
  audit({ action: "PUBLISH", entityType: "NOTICE", entityId: req.params.id, module: "NOTICE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id)));
});

router.delete("/:id", requirePermission("NOTICE:DELETE"), (req, res) => {
  if (!db.prepare(`SELECT 1 FROM notices WHERE id = ?`).get(req.params.id)) return fail(res, "Notice not found.", 404);
  db.prepare(`DELETE FROM notices WHERE id = ?`).run(req.params.id);
  audit({ action: "DELETE", entityType: "NOTICE", entityId: req.params.id, module: "NOTICE", performedBy: req.user.username, ipAddress: req.ip });
  return noContent(res);
});

/* ===== Notice Templates ===== */
const templates = Router();
templates.use(authenticate);

templates.get("/", requirePermission("NOTICE:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM notices WHERE isTemplate = 1`).all().map(hydrate));
});
templates.get("/:id", requirePermission("NOTICE:VIEW"), (req, res) => {
  const n = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id);
  if (!n) return fail(res, "Template not found.", 404);
  return ok(res, hydrate(n));
});
templates.post("/", requirePermission("NOTICE:CREATE"), (req, res) => {
  if (!req.body?.code) return fail(res, "Template code is required.", 400);
  const n = buildNotice(req.body, true);
  insertNotice(n);
  audit({ action: "CREATE", entityType: "NOTICE_TEMPLATE", entityId: n.id, module: "NOTICE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM notices WHERE id = ?`).get(n.id)), 201);
});
templates.put("/:id", requirePermission("NOTICE:UPDATE"), (req, res) => {
  const n = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id);
  if (!n) return fail(res, "Template not found.", 404);
  const b = req.body ?? {};
  const branding = b.brandingConfig ? (typeof b.brandingConfig === "string" ? b.brandingConfig : JSON.stringify(b.brandingConfig)) : n.brandingConfig;
  db.prepare(`UPDATE notices SET title=?, content=?, language=?, brandingConfig=?, purposeConfig=?, fieldsConfig=?, coverImageUrl=?, updatedAt=? WHERE id=?`).run(
    b.title ?? n.title, b.content ?? n.content, b.language ?? n.language, branding,
    b.purposeConfig ?? n.purposeConfig, b.fieldsConfig ?? n.fieldsConfig, b.coverImageUrl ?? n.coverImageUrl, now(), req.params.id
  );
  audit({ action: "UPDATE", entityType: "NOTICE_TEMPLATE", entityId: req.params.id, module: "NOTICE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM notices WHERE id = ?`).get(req.params.id)));
});
templates.delete("/:id", requirePermission("NOTICE:DELETE"), (req, res) => {
  if (!db.prepare(`SELECT 1 FROM notices WHERE id = ?`).get(req.params.id)) return fail(res, "Template not found.", 404);
  db.prepare(`DELETE FROM notices WHERE id = ?`).run(req.params.id);
  audit({ action: "DELETE", entityType: "NOTICE_TEMPLATE", entityId: req.params.id, module: "NOTICE", performedBy: req.user.username, ipAddress: req.ip });
  return noContent(res);
});

/* ===== Notice Consent Logs ===== */
const logs = Router();
logs.use(authenticate);

logs.get("/", requirePermission("NOTICE:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM notice_consent_logs`).all();
  if (req.query.noticeId) rows = rows.filter((r) => r.noticeId === req.query.noticeId);
  rows = rows.map((r) => ({
    ...r, consentGiven: !!r.consentGiven,
    acceptedPurposes: parseJson(r.acceptedPurposes, []), rejectedPurposes: parseJson(r.rejectedPurposes, []),
    collectedData: parseJson(r.collectedData, null),
  }));
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "consentedAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

logs.get("/notice-names", requirePermission("NOTICE:VIEW"), (req, res) => {
  const rows = db.prepare(`SELECT DISTINCT noticeId as id, noticeTitle as title FROM notice_consent_logs`).all();
  return ok(res, rows);
});

logs.post("/", requirePermission("NOTICE:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.noticeId || !b.dpPhone) return fail(res, "noticeId and dpPhone are required.", 400);
  const id = uuid();
  db.prepare(`INSERT INTO notice_consent_logs (id, noticeId, noticeTitle, noticeCode, dpPhone, dpName, consentGiven, acceptedPurposes, rejectedPurposes, collectedData, consentedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, b.noticeId, b.noticeTitle ?? "", b.noticeCode ?? "", b.dpPhone, `+91 ${b.dpPhone}`,
    b.consentGiven ? 1 : 0, JSON.stringify(b.acceptedPurposes ?? []), JSON.stringify(b.rejectedPurposes ?? []),
    b.collectedData ? JSON.stringify(b.collectedData) : null, now()
  );
  return ok(res, db.prepare(`SELECT * FROM notice_consent_logs WHERE id = ?`).get(id), 201);
});

export { templates as noticeTemplatesRouter, logs as noticeConsentLogsRouter };
export default router;
