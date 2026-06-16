import { Router } from "express";
import crypto from "crypto";
import { db } from "../db.js";
import { ok, fail, noContent } from "../lib/response.js";
import { uuid, now, parseJson } from "../lib/util.js";
import { audit } from "../lib/audit.js";
import { dispatchForEvent } from "../lib/notify.js";
import { issueOtp, verifyOtp, signDpToken, authenticateDp, MASTER_OTP_HINT } from "../lib/dp-auth.js";

const router = Router();

/* ============================= AUTH (public) ============================= */

function normalizePhone(raw) {
  return String(raw ?? "").replace(/\D/g, "");
}

/** POST /api/portal/auth/request-otp { phone } */
router.post("/auth/request-otp", (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (phone.length !== 10) return fail(res, "Enter a valid 10-digit mobile number.", 400);
  const code = issueOtp(phone);
  // Simulated SMS dispatch (logged) — no real gateway in this environment.
  dispatchForEvent("OTP", { recipient: phone, ucic: phone }, { entityType: "PORTAL_AUTH", entityId: phone });
  audit({ action: "OTP_REQUESTED", entityType: "PORTAL_AUTH", entityId: phone, module: "AUTH", performedBy: `dp:${phone}`, ipAddress: req.ip });
  // In dev/demo we return the code + master hint so the portal is testable.
  return ok(res, { sent: true, phone, devOtp: MASTER_OTP_HINT ? code : undefined, masterHint: MASTER_OTP_HINT });
});

/** POST /api/portal/auth/verify-otp { phone, otp } → DP token */
router.post("/auth/verify-otp", (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const otp = String(req.body?.otp ?? "").trim();
  if (phone.length !== 10 || otp.length !== 6) return fail(res, "Phone and 6-digit OTP are required.", 400);
  if (!verifyOtp(phone, otp)) {
    audit({ action: "OTP_FAILED", entityType: "PORTAL_AUTH", entityId: phone, module: "AUTH", performedBy: `dp:${phone}`, ipAddress: req.ip });
    return fail(res, "Invalid or expired OTP.", 401);
  }
  // Resolve or create the data principal (mirrors the public consent flow).
  let dp = db.prepare(`SELECT * FROM data_principals WHERE ucicId = ?`).get(phone);
  const t = now();
  if (!dp) {
    const id = uuid();
    db.prepare(`INSERT INTO data_principals (id, ucicId, name, phone, preferredLanguage, active, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?)`)
      .run(id, phone, `+91 ${phone}`, phone, "en", 1, t, t);
    dp = db.prepare(`SELECT * FROM data_principals WHERE id = ?`).get(id);
  }
  const token = signDpToken(dp);
  audit({ action: "PORTAL_LOGIN", entityType: "PORTAL_AUTH", entityId: dp.id, module: "AUTH", performedBy: `dp:${phone}`, ipAddress: req.ip });
  return ok(res, { token, dp: { id: dp.id, ucicId: dp.ucicId, name: dp.name, email: dp.email, phone: dp.phone, preferredLanguage: dp.preferredLanguage } });
});

/* ===================== Everything below requires a DP token ===================== */
router.use(authenticateDp);

/* ----------------------------- helpers ----------------------------- */
function hydrateConsent(r) {
  return { ...r, granularPreferences: parseJson(r.granularPreferences, null), onBehalfOfMinor: !!r.onBehalfOfMinor };
}
function artefactHashFor(c) {
  const canonical = JSON.stringify({
    dpUcicId: c.dpUcicId, purposeCode: c.purposeCode, consentModel: c.consentModel,
    status: c.status, grantedAt: c.grantedAt, version: c.version, granularPreferences: c.granularPreferences ?? null,
  });
  return "sha256:" + crypto.createHash("sha256").update(canonical).digest("hex");
}

/* ----------------------------- profile / me ----------------------------- */
router.get("/me", (req, res) => {
  const { id, ucicId } = req.dp;
  const c = (sql, ...a) => db.prepare(sql).get(...a).c;
  const dp = db.prepare(`SELECT id, ucicId, name, email, phone, dateOfBirth, preferredLanguage FROM data_principals WHERE id = ?`).get(id);
  return ok(res, {
    profile: dp,
    summary: {
      activeConsents: c(`SELECT COUNT(*) c FROM consents WHERE dpUcicId = ? AND status = 'ACTIVE'`, ucicId),
      totalConsents: c(`SELECT COUNT(*) c FROM consents WHERE dpUcicId = ?`, ucicId),
      openRequests: c(`SELECT COUNT(*) c FROM rights_requests WHERE dpId = ? AND status NOT IN ('COMPLETED','REJECTED')`, ucicId),
      openGrievances: c(`SELECT COUNT(*) c FROM grievances WHERE dpId = ? AND status NOT IN ('RESOLVED','CLOSED')`, ucicId),
      nominees: c(`SELECT COUNT(*) c FROM nominees WHERE dpId = ? AND status = 'ACTIVE'`, id),
    },
  });
});

router.put("/profile", (req, res) => {
  const b = req.body ?? {};
  const dp = db.prepare(`SELECT * FROM data_principals WHERE id = ?`).get(req.dp.id);
  db.prepare(`UPDATE data_principals SET email = ?, preferredLanguage = ?, updatedAt = ? WHERE id = ?`)
    .run(b.email ?? dp.email, b.preferredLanguage ?? dp.preferredLanguage, now(), req.dp.id);
  audit({ action: "UPDATE_PROFILE", entityType: "DATA_PRINCIPAL", entityId: req.dp.id, module: "RIGHTS", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip });
  const updated = db.prepare(`SELECT id, ucicId, name, email, phone, preferredLanguage FROM data_principals WHERE id = ?`).get(req.dp.id);
  return ok(res, updated);
});

/* ----------------------------- consents ----------------------------- */
router.get("/consents", (req, res) => {
  const rows = db.prepare(`SELECT * FROM consents WHERE dpUcicId = ? ORDER BY grantedAt DESC`).all(req.dp.ucicId);
  return ok(res, rows.map(hydrateConsent));
});

/** Ownership-checked fetch of one of MY consents. */
function myConsent(req) {
  const c = db.prepare(`SELECT * FROM consents WHERE id = ?`).get(req.params.id);
  if (!c || c.dpUcicId !== req.dp.ucicId) return null;
  return c;
}

router.get("/consents/:id/history", (req, res) => {
  if (!myConsent(req)) return fail(res, "Consent not found.", 404);
  const versions = db.prepare(`SELECT * FROM consent_versions WHERE consentId = ? ORDER BY version DESC`).all(req.params.id)
    .map((v) => ({ ...v, granularPreferences: parseJson(v.granularPreferences, null) }));
  return ok(res, versions);
});

router.get("/consents/:id/receipt", (req, res) => {
  const c = myConsent(req);
  if (!c) return fail(res, "Consent not found.", 404);
  const org = parseJson(db.prepare(`SELECT value FROM settings WHERE key='organization'`).get()?.value, {});
  audit({ action: "EXPORT", entityType: "CONSENT", entityId: c.id, module: "CONSENT", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip, details: "receipt (portal)" });
  return ok(res, {
    receiptId: c.id, standard: "MeitY Electronic Consent Framework (ISO/IEC 29184 aligned)",
    dataFiduciary: org.orgName ?? "Kerala State Cooperative Bank",
    dataPrincipal: { name: c.dpName, ucic: c.dpUcicId },
    purpose: { code: c.purposeCode, name: c.purposeName },
    consentModel: c.consentModel, status: c.status, collectionMode: c.collectionMode, channel: c.channel,
    grantedAt: c.grantedAt, expiresAt: c.expiresAt, version: c.version,
    artefactHash: c.artefactHash, signatureStatus: c.signatureStatus, generatedAt: now(),
  });
});

router.post("/consents/:id/withdraw", (req, res) => {
  const c = myConsent(req);
  if (!c) return fail(res, "Consent not found.", 404);
  if (c.status !== "ACTIVE") return fail(res, `This consent is already ${c.status.toLowerCase()}.`, 400);
  const reason = req.body?.reason ?? "Withdrawn by data principal via portal";
  const t = now();
  const next = { ...c, status: "WITHDRAWN", version: c.version + 1, granularPreferences: parseJson(c.granularPreferences, null) };
  next.artefactHash = artefactHashFor(next);
  db.prepare(`UPDATE consents SET status='WITHDRAWN', withdrawnAt=?, withdrawalReason=?, version=?, artefactHash=?, updatedAt=? WHERE id=?`)
    .run(t, reason, next.version, next.artefactHash, t, c.id);
  db.prepare(`INSERT INTO consent_versions (id, consentId, version, status, changedBy, changeReason, granularPreferences, artefactHash, createdAt) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(uuid(), c.id, next.version, "WITHDRAWN", `dp:${req.dp.ucicId}`, reason, null, next.artefactHash, t);
  dispatchForEvent("CONSENT_WITHDRAWN", { dpName: c.dpName, purposeName: c.purposeName, ucic: c.dpUcicId }, { entityType: "CONSENT", entityId: c.id });
  audit({ action: "WITHDRAW", entityType: "CONSENT", entityId: c.id, module: "CONSENT", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip, details: reason });
  return ok(res, hydrateConsent(db.prepare(`SELECT * FROM consents WHERE id = ?`).get(c.id)));
});

/* ----------------------------- rights requests ----------------------------- */
router.get("/rights", (req, res) => {
  const rows = db.prepare(`SELECT * FROM rights_requests WHERE dpId = ? ORDER BY createdAt DESC`).all(req.dp.ucicId);
  return ok(res, rows);
});

router.get("/rights/:id/actions", (req, res) => {
  const r = db.prepare(`SELECT * FROM rights_requests WHERE id = ?`).get(req.params.id);
  if (!r || r.dpId !== req.dp.ucicId) return fail(res, "Request not found.", 404);
  return ok(res, db.prepare(`SELECT * FROM rights_actions WHERE requestId = ? ORDER BY createdAt ASC`).all(req.params.id));
});

const SLA_DAYS = { ACCESS: 30, CORRECTION: 30, ERASURE: 30, NOMINATION: 30, PORTABILITY: 30 };
router.post("/rights", (req, res) => {
  const type = String(req.body?.type ?? "").toUpperCase();
  if (!["ACCESS", "CORRECTION", "ERASURE", "PORTABILITY", "NOMINATION"].includes(type)) return fail(res, "Invalid request type.", 400);
  const id = uuid();
  const t = now();
  const count = db.prepare(`SELECT COUNT(*) c FROM rights_requests`).get().c + 1;
  const ref = `RR-${String(count).padStart(4, "0")}`;
  const slaDeadline = new Date(Date.now() + (SLA_DAYS[type] ?? 30) * 86400 * 1000).toISOString();
  db.prepare(`INSERT INTO rights_requests (id, dpId, dpName, type, status, description, referenceId, slaDeadline, channel, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, req.dp.ucicId, req.dp.name, type, "SUBMITTED", req.body?.description ?? "", ref, slaDeadline, "PORTAL", t, t);
  db.prepare(`INSERT INTO rights_actions (id, requestId, actorId, actorName, action, notes, createdAt) VALUES (?,?,?,?,?,?,?)`)
    .run(uuid(), id, req.dp.id, req.dp.name, "SUBMITTED", "Submitted via data-principal portal", t);
  dispatchForEvent("RIGHTS_REQUEST_RECEIVED", { dpName: req.dp.name, referenceId: ref, ucic: req.dp.ucicId }, { entityType: "RIGHTS", entityId: id });
  audit({ action: "CREATE", entityType: "RIGHTS", entityId: id, module: "RIGHTS", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM rights_requests WHERE id = ?`).get(id), 201);
});

/* ----------------------------- grievances ----------------------------- */
router.get("/grievances", (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM grievances WHERE dpId = ? ORDER BY createdAt DESC`).all(req.dp.ucicId));
});

function myGrievance(req) {
  const g = db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(req.params.id);
  if (!g || g.dpId !== req.dp.ucicId) return null;
  return g;
}

router.get("/grievances/:id/messages", (req, res) => {
  if (!myGrievance(req)) return fail(res, "Grievance not found.", 404);
  return ok(res, db.prepare(`SELECT * FROM grievance_messages WHERE grievanceId = ? ORDER BY createdAt ASC`).all(req.params.id));
});

router.post("/grievances/:id/messages", (req, res) => {
  if (!myGrievance(req)) return fail(res, "Grievance not found.", 404);
  const content = req.body?.content;
  if (!content) return fail(res, "Message content is required.", 400);
  const id = uuid();
  db.prepare(`INSERT INTO grievance_messages (id, grievanceId, senderRole, senderName, content, createdAt) VALUES (?,?,?,?,?,?)`)
    .run(id, req.params.id, "DATA_PRINCIPAL", req.dp.name, content, now());
  audit({ action: "MESSAGE", entityType: "GRIEVANCE", entityId: req.params.id, module: "GRIEVANCE", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM grievance_messages WHERE id = ?`).get(id), 201);
});

router.post("/grievances", (req, res) => {
  if (!req.body?.description) return fail(res, "Description is required.", 400);
  const id = uuid();
  const t = now();
  const count = db.prepare(`SELECT COUNT(*) c FROM grievances`).get().c + 1;
  const ticketId = `GRV-${String(count).padStart(4, "0")}`;
  const slaDeadline = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
  db.prepare(`INSERT INTO grievances (id, dpId, dpName, category, description, status, priority, ticketId, slaDeadline, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, req.dp.ucicId, req.dp.name, req.body.category ?? "General", req.body.description, "OPEN", req.body.priority ?? "MEDIUM", ticketId, slaDeadline, t, t);
  dispatchForEvent("GRIEVANCE_RECEIVED", { dpName: req.dp.name, ticketId, ucic: req.dp.ucicId }, { entityType: "GRIEVANCE", entityId: id });
  audit({ action: "CREATE", entityType: "GRIEVANCE", entityId: id, module: "GRIEVANCE", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip });
  return ok(res, db.prepare(`SELECT * FROM grievances WHERE id = ?`).get(id), 201);
});

/* ----------------------------- nominees (DPDP §14) ----------------------------- */
function hydrateNominee(n) {
  return { ...n, canAccess: !!n.canAccess, canWithdraw: !!n.canWithdraw, canErase: !!n.canErase };
}

router.get("/nominees", (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM nominees WHERE dpId = ? ORDER BY createdAt DESC`).all(req.dp.id).map(hydrateNominee));
});

router.post("/nominees", (req, res) => {
  const b = req.body ?? {};
  if (!b.nomineeName || !b.nomineeRelation) return fail(res, "Nominee name and relationship are required.", 400);
  const id = uuid();
  const t = now();
  db.prepare(`INSERT INTO nominees (id, dpId, dpName, nomineeName, nomineeRelation, nomineePhone, nomineeEmail, canAccess, canWithdraw, canErase, status, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, req.dp.id, req.dp.name, b.nomineeName, b.nomineeRelation, b.nomineePhone ?? null, b.nomineeEmail ?? null,
      b.canAccess === false ? 0 : 1, b.canWithdraw ? 1 : 0, b.canErase ? 1 : 0, "ACTIVE", t, t);
  audit({ action: "CREATE", entityType: "NOMINEE", entityId: id, module: "RIGHTS", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip });
  return ok(res, hydrateNominee(db.prepare(`SELECT * FROM nominees WHERE id = ?`).get(id)), 201);
});

function myNominee(req) {
  const n = db.prepare(`SELECT * FROM nominees WHERE id = ?`).get(req.params.id);
  if (!n || n.dpId !== req.dp.id) return null;
  return n;
}

router.put("/nominees/:id", (req, res) => {
  const n = myNominee(req);
  if (!n) return fail(res, "Nominee not found.", 404);
  const b = req.body ?? {};
  db.prepare(`UPDATE nominees SET nomineeName=?, nomineeRelation=?, nomineePhone=?, nomineeEmail=?, canAccess=?, canWithdraw=?, canErase=?, updatedAt=? WHERE id=?`)
    .run(b.nomineeName ?? n.nomineeName, b.nomineeRelation ?? n.nomineeRelation, b.nomineePhone ?? n.nomineePhone, b.nomineeEmail ?? n.nomineeEmail,
      b.canAccess === undefined ? n.canAccess : (b.canAccess ? 1 : 0),
      b.canWithdraw === undefined ? n.canWithdraw : (b.canWithdraw ? 1 : 0),
      b.canErase === undefined ? n.canErase : (b.canErase ? 1 : 0), now(), req.params.id);
  audit({ action: "UPDATE", entityType: "NOMINEE", entityId: req.params.id, module: "RIGHTS", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip });
  return ok(res, hydrateNominee(db.prepare(`SELECT * FROM nominees WHERE id = ?`).get(req.params.id)));
});

router.delete("/nominees/:id", (req, res) => {
  if (!myNominee(req)) return fail(res, "Nominee not found.", 404);
  db.prepare(`DELETE FROM nominees WHERE id = ?`).run(req.params.id);
  audit({ action: "DELETE", entityType: "NOMINEE", entityId: req.params.id, module: "RIGHTS", performedBy: `dp:${req.dp.ucicId}`, ipAddress: req.ip });
  return noContent(res);
});

/* ----------------------------- notices (transparency) ----------------------------- */
router.get("/notices", (req, res) => {
  const rows = db.prepare(`SELECT id, code, title, content, language, version, publishedAt FROM notices WHERE isTemplate = 0 AND status = 'PUBLISHED' ORDER BY updatedAt DESC`).all();
  return ok(res, rows);
});

export default router;
