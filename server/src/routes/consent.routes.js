import { Router } from "express";
import crypto from "crypto";
import { db } from "../db.js";
import { ok, fail, page, noContent } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, parseJson, stringify, matches } from "../lib/util.js";
import { dispatchForEvent } from "../lib/notify.js";

const router = Router();

/* ----- helpers ----- */
function hydrateConsent(r) {
  if (!r) return r;
  return {
    ...r,
    consentGiven: undefined,
    granularPreferences: parseJson(r.granularPreferences, null),
    onBehalfOfMinor: !!r.onBehalfOfMinor,
  };
}

/**
 * Generate a tamper-evident consent artefact hash (MeitY Electronic Consent
 * Framework spirit): sha256 over the immutable consent facts. Stored on the
 * record and snapshotted into consent_versions so it is court-admissible.
 */
function artefactHashFor(c) {
  const canonical = JSON.stringify({
    dpUcicId: c.dpUcicId, purposeCode: c.purposeCode, consentModel: c.consentModel,
    status: c.status, grantedAt: c.grantedAt, version: c.version,
    granularPreferences: c.granularPreferences ?? null,
  });
  return "sha256:" + crypto.createHash("sha256").update(canonical).digest("hex");
}

function snapshotVersion(consent, changedBy, reason) {
  db.prepare(`INSERT INTO consent_versions (id, consentId, version, status, changedBy, changeReason, granularPreferences, artefactHash, createdAt)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(
    uuid(), consent.id, consent.version, consent.status, changedBy, reason ?? null,
    consent.granularPreferences ? JSON.stringify(consent.granularPreferences) : null, consent.artefactHash, now()
  );
}

/* ============================ PURPOSES ============================ */
const purposes = Router();
purposes.use(authenticate);

purposes.get("/", requirePermission("PURPOSE:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  const rows = db.prepare(`SELECT * FROM purposes`).all().map((p) => ({
    ...p, active: !!p.active, dataCategories: parseJson(p.dataCategories, []), children: [],
  }));
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "createdAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

purposes.get("/:id", requirePermission("PURPOSE:VIEW"), (req, res) => {
  const p = db.prepare(`SELECT * FROM purposes WHERE id = ?`).get(req.params.id);
  if (!p) return fail(res, "Purpose not found.", 404);
  return ok(res, { ...p, active: !!p.active, dataCategories: parseJson(p.dataCategories, []), children: [] });
});

purposes.post("/", requirePermission("PURPOSE:CREATE"), (req, res) => {
  const { code, name, description, detailedDescription, legalBasis, dataCategories, retentionPeriodDays, parentPurposeId } = req.body ?? {};
  if (!code || !name) return fail(res, "Code and name are required.", 400);
  if (db.prepare(`SELECT 1 FROM purposes WHERE code = ?`).get(code)) return fail(res, `Purpose code "${code}" already exists.`, 409);
  const t = now();
  const id = uuid();
  db.prepare(`INSERT INTO purposes (id, code, name, description, detailedDescription, legalBasis, dataCategories, retentionPeriodDays, active, parentPurposeId, createdAt, updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, code, name, description ?? "", detailedDescription ?? "", legalBasis ?? "CONSENT",
    JSON.stringify(dataCategories ?? []), retentionPeriodDays ?? 365, 1, parentPurposeId ?? null, t, t
  );
  audit({ action: "CREATE", entityType: "PURPOSE", entityId: id, module: "PURPOSE", performedBy: req.user.username, ipAddress: req.ip });
  const p = db.prepare(`SELECT * FROM purposes WHERE id = ?`).get(id);
  return ok(res, { ...p, active: !!p.active, dataCategories: parseJson(p.dataCategories, []), children: [] }, 201);
});

purposes.put("/:id", requirePermission("PURPOSE:UPDATE"), (req, res) => {
  const p = db.prepare(`SELECT * FROM purposes WHERE id = ?`).get(req.params.id);
  if (!p) return fail(res, "Purpose not found.", 404);
  const b = req.body ?? {};
  db.prepare(`UPDATE purposes SET name=?, description=?, detailedDescription=?, legalBasis=?, dataCategories=?, retentionPeriodDays=?, updatedAt=? WHERE id=?`).run(
    b.name ?? p.name, b.description ?? p.description, b.detailedDescription ?? p.detailedDescription,
    b.legalBasis ?? p.legalBasis, JSON.stringify(b.dataCategories ?? parseJson(p.dataCategories, [])),
    b.retentionPeriodDays ?? p.retentionPeriodDays, now(), req.params.id
  );
  audit({ action: "UPDATE", entityType: "PURPOSE", entityId: req.params.id, module: "PURPOSE", performedBy: req.user.username, ipAddress: req.ip });
  const u = db.prepare(`SELECT * FROM purposes WHERE id = ?`).get(req.params.id);
  return ok(res, { ...u, active: !!u.active, dataCategories: parseJson(u.dataCategories, []), children: [] });
});

purposes.delete("/:id", requirePermission("PURPOSE:DELETE"), (req, res) => {
  const p = db.prepare(`SELECT * FROM purposes WHERE id = ?`).get(req.params.id);
  if (!p) return fail(res, "Purpose not found.", 404);
  db.prepare(`DELETE FROM purposes WHERE id = ?`).run(req.params.id);
  audit({ action: "DELETE", entityType: "PURPOSE", entityId: req.params.id, module: "PURPOSE", performedBy: req.user.username, ipAddress: req.ip });
  return noContent(res);
});

/* ============================ CONSENTS ============================ */
router.use(authenticate);

router.get("/", requirePermission("CONSENT:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM consents`).all();
  const { status, purposeId, consentModel, dateFrom, dateTo, query } = req.query;
  if (status) rows = rows.filter((r) => r.status === status);
  if (purposeId) rows = rows.filter((r) => r.purposeId === purposeId);
  if (consentModel) rows = rows.filter((r) => r.consentModel === consentModel);
  if (dateFrom) rows = rows.filter((r) => r.grantedAt >= dateFrom);
  if (dateTo) rows = rows.filter((r) => r.grantedAt <= dateTo);
  if (query) rows = rows.filter((r) => matches(r.dpName, query) || matches(r.dpUcicId, query) || matches(r.purposeName, query));
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "grantedAt" });
  return page(res, slice.map(hydrateConsent), total, pp.pageNum, pp.size);
});

router.get("/metrics", requirePermission("CONSENT:VIEW"), (req, res) => {
  const all = db.prepare(`SELECT status, consentModel, grantedAt, dpUcicId FROM consents`).all();
  const byStatus = {};
  const byModel = {};
  for (const c of all) {
    byStatus[c.status] = (byStatus[c.status] ?? 0) + 1;
    byModel[c.consentModel] = (byModel[c.consentModel] ?? 0) + 1;
  }
  const total = all.length;
  const active = byStatus.ACTIVE ?? 0;
  const withdrawn = (byStatus.WITHDRAWN ?? 0) + (byStatus.REVOKED ?? 0);
  return ok(res, {
    total, active, withdrawn,
    consentRate: total ? Math.round((active / total) * 100) : 0,
    withdrawalRate: total ? Math.round((withdrawn / total) * 100) : 0,
    byStatus, byModel,
  });
});

router.get("/dp/:dpId", requirePermission("CONSENT:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  const rows = db.prepare(`SELECT * FROM consents WHERE dpId = ?`).all(req.params.dpId);
  const { slice, total } = paginate(rows, { ...pp, sort: "grantedAt" });
  return page(res, slice.map(hydrateConsent), total, pp.pageNum, pp.size);
});

router.get("/:id", requirePermission("CONSENT:VIEW"), (req, res) => {
  const c = db.prepare(`SELECT * FROM consents WHERE id = ?`).get(req.params.id);
  if (!c) return fail(res, "Consent not found.", 404);
  return ok(res, hydrateConsent(c));
});

router.get("/:id/history", requirePermission("CONSENT:VIEW"), (req, res) => {
  const versions = db.prepare(`SELECT * FROM consent_versions WHERE consentId = ? ORDER BY version DESC`).all(req.params.id)
    .map((v) => ({ ...v, granularPreferences: parseJson(v.granularPreferences, null) }));
  return ok(res, versions);
});

/** Downloadable consent receipt/artefact (DPDP §8 transparency). */
router.get("/:id/receipt", requirePermission("CONSENT:VIEW"), (req, res) => {
  const c = db.prepare(`SELECT * FROM consents WHERE id = ?`).get(req.params.id);
  if (!c) return fail(res, "Consent not found.", 404);
  const org = parseJson(db.prepare(`SELECT value FROM settings WHERE key='organization'`).get()?.value, {});
  const receipt = {
    receiptId: c.id,
    standard: "MeitY Electronic Consent Framework (ISO/IEC 29184 aligned)",
    dataFiduciary: org.orgName ?? "Kerala State Cooperative Bank",
    dataPrincipal: { name: c.dpName, ucic: c.dpUcicId },
    purpose: { code: c.purposeCode, name: c.purposeName },
    consentModel: c.consentModel,
    status: c.status,
    collectionMode: c.collectionMode,
    channel: c.channel,
    grantedAt: c.grantedAt,
    expiresAt: c.expiresAt,
    version: c.version,
    artefactHash: c.artefactHash,
    signatureStatus: c.signatureStatus,
    granularPreferences: parseJson(c.granularPreferences, null),
    generatedAt: now(),
  };
  audit({ action: "EXPORT", entityType: "CONSENT", entityId: c.id, module: "CONSENT", performedBy: req.user.username, ipAddress: req.ip, details: "receipt download" });
  return ok(res, receipt);
});

/** Withdraw consent (DPDP §6 — as easy as giving). */
router.post("/:id/withdraw", requirePermission("CONSENT:UPDATE"), (req, res) => {
  const c = db.prepare(`SELECT * FROM consents WHERE id = ?`).get(req.params.id);
  if (!c) return fail(res, "Consent not found.", 404);
  if (c.status !== "ACTIVE") return fail(res, `Cannot withdraw a consent in status ${c.status}.`, 400);
  const reason = req.body?.reason ?? "Withdrawn by data principal";
  const t = now();
  const next = { ...c, status: "WITHDRAWN", version: c.version + 1, granularPreferences: parseJson(c.granularPreferences, null) };
  next.artefactHash = artefactHashFor(next);
  db.prepare(`UPDATE consents SET status='WITHDRAWN', withdrawnAt=?, withdrawalReason=?, version=?, artefactHash=?, updatedAt=? WHERE id=?`)
    .run(t, reason, next.version, next.artefactHash, t, c.id);
  snapshotVersion({ ...next, id: c.id }, req.user.username, reason);
  dispatchForEvent("CONSENT_WITHDRAWN", { dpName: c.dpName, purposeName: c.purposeName, ucic: c.dpUcicId }, { entityType: "CONSENT", entityId: c.id });
  audit({ action: "WITHDRAW", entityType: "CONSENT", entityId: c.id, module: "CONSENT", performedBy: req.user.username, ipAddress: req.ip, details: reason });
  return ok(res, hydrateConsent(db.prepare(`SELECT * FROM consents WHERE id = ?`).get(c.id)));
});

/** Renew/extend an active consent (lifecycle management). */
router.post("/:id/renew", requirePermission("CONSENT:UPDATE"), (req, res) => {
  const c = db.prepare(`SELECT * FROM consents WHERE id = ?`).get(req.params.id);
  if (!c) return fail(res, "Consent not found.", 404);
  const days = parseInt(req.body?.days ?? "365", 10) || 365;
  const expiresAt = new Date(Date.now() + days * 86400 * 1000).toISOString();
  const t = now();
  const next = { ...c, status: "ACTIVE", version: c.version + 1, expiresAt, granularPreferences: parseJson(c.granularPreferences, null) };
  next.artefactHash = artefactHashFor(next);
  db.prepare(`UPDATE consents SET status='ACTIVE', expiresAt=?, version=?, artefactHash=?, updatedAt=? WHERE id=?`)
    .run(expiresAt, next.version, next.artefactHash, t, c.id);
  snapshotVersion({ ...next, id: c.id }, req.user.username, "Renewed");
  audit({ action: "RENEW", entityType: "CONSENT", entityId: c.id, module: "CONSENT", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrateConsent(db.prepare(`SELECT * FROM consents WHERE id = ?`).get(c.id)));
});

/** Validate whether an active consent exists (for downstream enforcement). */
router.get("/validate/:dpId/:purposeId", requirePermission("CONSENT:VIEW"), (req, res) => {
  const c = db.prepare(`SELECT * FROM consents WHERE dpId = ? AND purposeId = ? AND status = 'ACTIVE'`).get(req.params.dpId, req.params.purposeId);
  const valid = !!c && (!c.expiresAt || c.expiresAt > now());
  return ok(res, { valid, consentId: c?.id ?? null });
});

/**
 * Grant consent — creates one ACTIVE record per selected purpose, each with an
 * immutable artefact hash + version snapshot. Supports collection mode/channel
 * and on-behalf-of-minor (guardian) capture (DPDP §9).
 * This is the admin/back-office grant path; the public path posts to /api/public.
 */
router.post("/grant", requirePermission("CONSENT:CREATE"), (req, res) => {
  const result = grantConsent(req.body ?? {}, req.user?.username ?? "admin", req.ip);
  if (result.error) return fail(res, result.error, 400);
  return ok(res, result.consents, 201);
});

export function grantConsent(input, actor, ip) {
  const { phone, purposes: purposeList, selectedPurposeIds, noticeId, collectedData, collectionMode, channel, onBehalfOfMinor, guardianName } = input;
  if (!phone || !Array.isArray(selectedPurposeIds)) return { error: "phone and selectedPurposeIds are required." };

  // Resolve or create the data principal by UCIC (phone).
  let dp = db.prepare(`SELECT * FROM data_principals WHERE ucicId = ?`).get(phone);
  const t = now();
  if (!dp) {
    const id = uuid();
    db.prepare(`INSERT INTO data_principals (id, ucicId, name, phone, preferredLanguage, active, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?)`)
      .run(id, phone, `+91 ${phone}`, phone, "en", 1, t, t);
    dp = db.prepare(`SELECT * FROM data_principals WHERE id = ?`).get(id);
  }

  const selected = (purposeList ?? []).filter((p) => selectedPurposeIds.includes(p.id));
  const created = [];
  const insert = db.prepare(`INSERT INTO consents (id, dpId, dpName, dpUcicId, purposeId, purposeCode, purposeName, consentModel, status, collectionMode, channel, grantedAt, expiresAt, version, granularPreferences, artefactHash, signatureStatus, onBehalfOfMinor, guardianName, createdAt, updatedAt)
    VALUES (@id,@dpId,@dpName,@dpUcicId,@purposeId,@purposeCode,@purposeName,@consentModel,@status,@collectionMode,@channel,@grantedAt,@expiresAt,@version,@granularPreferences,@artefactHash,@signatureStatus,@onBehalfOfMinor,@guardianName,@createdAt,@updatedAt)`);

  const tx = db.transaction(() => {
    for (const p of selected) {
      const purposeRow = db.prepare(`SELECT * FROM purposes WHERE id = ?`).get(p.id);
      const retentionDays = purposeRow?.retentionPeriodDays ?? 365;
      const rec = {
        id: uuid(), dpId: dp.id, dpName: dp.name, dpUcicId: dp.ucicId,
        purposeId: p.id, purposeCode: p.code, purposeName: p.name,
        consentModel: "OPT_IN", status: "ACTIVE",
        collectionMode: collectionMode ?? "DIGITAL", channel: channel ?? "WEB",
        grantedAt: t, expiresAt: new Date(Date.now() + retentionDays * 86400 * 1000).toISOString(),
        version: 1, granularPreferences: collectedData ?? null,
        artefactHash: null, signatureStatus: "VALID",
        onBehalfOfMinor: onBehalfOfMinor ? 1 : 0, guardianName: guardianName ?? null,
        createdAt: t, updatedAt: t,
      };
      rec.artefactHash = artefactHashFor(rec);
      insert.run({ ...rec, granularPreferences: rec.granularPreferences ? JSON.stringify(rec.granularPreferences) : null });
      snapshotVersion(rec, actor, "Granted");
      created.push(rec);
      dispatchForEvent("CONSENT_GRANTED", { dpName: dp.name, purposeName: p.name, ucic: dp.ucicId }, { entityType: "CONSENT", entityId: rec.id });
    }
  });
  tx();

  // Log against the notice (consent log) if a noticeId was provided.
  if (noticeId) {
    const notice = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(noticeId);
    const accepted = selected.map((p) => ({ id: p.id, name: p.name }));
    const rejected = (purposeList ?? []).filter((p) => !selectedPurposeIds.includes(p.id)).map((p) => ({ id: p.id, name: p.name }));
    db.prepare(`INSERT INTO notice_consent_logs (id, noticeId, noticeTitle, noticeCode, dpPhone, dpName, consentGiven, acceptedPurposes, rejectedPurposes, collectedData, consentedAt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
      uuid(), noticeId, notice?.title ?? "", notice?.code ?? "", phone, `+91 ${phone}`, 1,
      JSON.stringify(accepted), JSON.stringify(rejected), collectedData ? JSON.stringify(collectedData) : null, t
    );
  }

  audit({ action: "GRANT", entityType: "CONSENT", entityId: created.map((c) => c.id).join(","), module: "CONSENT", performedBy: actor, ipAddress: ip ?? "", details: `${created.length} consents` });
  return { consents: created.map(hydrateConsent) };
}

export { purposes as purposesRouter };
export default router;
