import { Router } from "express";
import { db } from "../db.js";
import { ok, fail } from "../lib/response.js";
import { parseJson, uuid, now } from "../lib/util.js";
import { grantConsent } from "./consent.routes.js";

/**
 * Public, unauthenticated endpoints for the data-principal-facing consent page.
 * No admin JWT required — these back the /consent/grant public journey.
 */
const router = Router();

/** Fetch a published notice by code or id, with its linked purposes resolved. */
router.get("/notice/:codeOrId", (req, res) => {
  const key = req.params.codeOrId;
  let notice = db.prepare(`SELECT * FROM notices WHERE id = ? OR code = ?`).get(key, key);
  if (!notice) return fail(res, "Notice not found.", 404);
  const purposeConfig = parseJson(notice.purposeConfig, []);
  const purposeIds = purposeConfig.map((p) => p.purposeId);
  let purposes = [];
  if (purposeIds.length) {
    const ph = purposeIds.map(() => "?").join(",");
    const rows = db.prepare(`SELECT id, code, name, description FROM purposes WHERE id IN (${ph})`).all(...purposeIds);
    purposes = purposeConfig.map((pc) => {
      const p = rows.find((r) => r.id === pc.purposeId);
      return p ? { ...p, isRequired: pc.isRequired, displayOrder: pc.displayOrder } : null;
    }).filter(Boolean).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }
  return ok(res, {
    id: notice.id, code: notice.code, title: notice.title, content: notice.content, language: notice.language,
    brandingConfig: parseJson(notice.brandingConfig, null), fieldsConfig: parseJson(notice.fieldsConfig, []),
    purposes,
  });
});

/** Public consent grant — used by the data principal's OTP-verified flow. */
router.post("/consent/grant", (req, res) => {
  const result = grantConsent(req.body ?? {}, "public-portal", req.ip);
  if (result.error) return fail(res, result.error, 400);
  return ok(res, result.consents, 201);
});

/** Public self-serve: look up a data principal's active consents by phone (UCIC). */
router.get("/my-consents/:phone", (req, res) => {
  const rows = db.prepare(`SELECT id, purposeName, purposeCode, status, grantedAt, expiresAt, version FROM consents WHERE dpUcicId = ? ORDER BY grantedAt DESC`).all(req.params.phone);
  return ok(res, rows);
});

/** Public self-serve: submit a data-rights or grievance request from the portal. */
router.post("/request", (req, res) => {
  const b = req.body ?? {};
  if (!b.phone || !b.type) return fail(res, "phone and type are required.", 400);
  const dp = db.prepare(`SELECT * FROM data_principals WHERE ucicId = ?`).get(b.phone);
  const dpName = dp?.name ?? `+91 ${b.phone}`;
  const id = uuid();
  const t = now();
  if (b.type === "GRIEVANCE") {
    const count = db.prepare(`SELECT COUNT(*) c FROM grievances`).get().c + 1;
    const ticketId = `GRV-${String(count).padStart(4, "0")}`;
    db.prepare(`INSERT INTO grievances (id, dpId, dpName, category, description, status, priority, ticketId, slaDeadline, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id, b.phone, dpName, b.category ?? "General", b.description ?? "", "OPEN", "MEDIUM", ticketId, new Date(Date.now() + 7 * 86400000).toISOString(), t, t);
    return ok(res, { id, ticketId, type: "GRIEVANCE" }, 201);
  }
  const count = db.prepare(`SELECT COUNT(*) c FROM rights_requests`).get().c + 1;
  const ref = `RR-${String(count).padStart(4, "0")}`;
  db.prepare(`INSERT INTO rights_requests (id, dpId, dpName, type, status, description, referenceId, slaDeadline, channel, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, b.phone, dpName, b.type, "SUBMITTED", b.description ?? "", ref, new Date(Date.now() + 30 * 86400000).toISOString(), "PORTAL", t, t);
  return ok(res, { id, referenceId: ref, type: b.type }, 201);
});

export default router;
