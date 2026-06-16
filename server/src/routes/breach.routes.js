import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, parseJson, matches } from "../lib/util.js";
import { dispatchForEvent } from "../lib/notify.js";

const router = Router();
router.use(authenticate);

function hydrate(b) {
  if (!b) return b;
  return { ...b, dataCategoriesAffected: parseJson(b.dataCategoriesAffected, []) };
}

// Dashboard MUST be declared before "/:id" so it isn't captured as an id.
router.get("/dashboard", requirePermission("BREACH:VIEW"), (req, res) => {
  const all = db.prepare(`SELECT * FROM breaches`).all();
  const bySeverity = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  const byStatus = { DETECTED: 0, INVESTIGATING: 0, CONTAINED: 0, RESOLVED: 0, CLOSED: 0 };
  let resolvedDays = 0, resolvedCount = 0;
  for (const b of all) {
    bySeverity[b.severity] = (bySeverity[b.severity] ?? 0) + 1;
    byStatus[b.status] = (byStatus[b.status] ?? 0) + 1;
    if ((b.status === "RESOLVED" || b.status === "CLOSED") && b.detectedAt) {
      resolvedDays += (new Date(b.updatedAt) - new Date(b.detectedAt)) / 86400000;
      resolvedCount++;
    }
  }
  return ok(res, {
    totalIncidents: all.length, bySeverity, byStatus,
    avgResolutionDays: resolvedCount ? Math.round((resolvedDays / resolvedCount) * 10) / 10 : 0,
  });
});

router.get("/", requirePermission("BREACH:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM breaches`).all();
  const { severity, status, query } = req.query;
  if (severity) rows = rows.filter((r) => r.severity === severity);
  if (status) rows = rows.filter((r) => r.status === status);
  if (query) rows = rows.filter((r) => matches(r.title, query) || matches(r.description, query) || matches(r.sourceType, query));
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "detectedAt" });
  return page(res, slice.map(hydrate), total, pp.pageNum, pp.size);
});

router.get("/:id", requirePermission("BREACH:VIEW"), (req, res) => {
  const b = db.prepare(`SELECT * FROM breaches WHERE id = ?`).get(req.params.id);
  if (!b) return fail(res, "Breach not found.", 404);
  return ok(res, hydrate(b));
});

router.post("/", requirePermission("BREACH:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.title) return fail(res, "title is required.", 400);
  const id = uuid();
  const t = now();
  const certInDeadline = new Date(Date.now() + 6 * 3600 * 1000).toISOString(); // CERT-In 6h
  const dpbDeadline = new Date(Date.now() + 72 * 3600 * 1000).toISOString();    // DPB ~72h
  db.prepare(`INSERT INTO breaches (id, title, description, severity, status, source, sourceType, detectedAt, certInDeadline, dpbDeadline, affectedDpCount, estimatedAffectedCount, dataCategoriesAffected, createdBy, createdAt, updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, b.title, b.description ?? "", b.severity ?? "MEDIUM", "DETECTED", b.source ?? "Manual Report", b.sourceType ?? "Internal Detection",
    t, certInDeadline, dpbDeadline, 0, b.estimatedAffectedCount ?? 0, JSON.stringify(b.dataCategoriesAffected ?? []), req.user.username, t, t
  );
  audit({ action: "CREATE", entityType: "BREACH", entityId: id, module: "BREACH", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM breaches WHERE id = ?`).get(id)), 201);
});

router.put("/:id/status", requirePermission("BREACH:UPDATE"), (req, res) => {
  const b = db.prepare(`SELECT * FROM breaches WHERE id = ?`).get(req.params.id);
  if (!b) return fail(res, "Breach not found.", 404);
  const { status, notes } = req.body ?? {};
  if (!status) return fail(res, "status is required.", 400);
  db.prepare(`UPDATE breaches SET status=?, remediationNotes=?, updatedAt=? WHERE id=?`).run(status, notes ?? b.remediationNotes, now(), req.params.id);
  audit({ action: "STATUS_CHANGE", entityType: "BREACH", entityId: req.params.id, module: "BREACH", performedBy: req.user.username, ipAddress: req.ip, details: `→ ${status}` });
  return ok(res, hydrate(db.prepare(`SELECT * FROM breaches WHERE id = ?`).get(req.params.id)));
});

router.put("/:id", requirePermission("BREACH:UPDATE"), (req, res) => {
  const b = db.prepare(`SELECT * FROM breaches WHERE id = ?`).get(req.params.id);
  if (!b) return fail(res, "Breach not found.", 404);
  const x = req.body ?? {};
  db.prepare(`UPDATE breaches SET rootCause=?, remediationNotes=?, investigationLead=?, assignedTo=?, affectedDpCount=?, dataCategoriesAffected=?, updatedAt=? WHERE id=?`).run(
    x.rootCause ?? b.rootCause, x.remediationNotes ?? b.remediationNotes, x.investigationLead ?? b.investigationLead,
    x.assignedTo ?? b.assignedTo, x.affectedDpCount ?? b.affectedDpCount,
    JSON.stringify(x.dataCategoriesAffected ?? parseJson(b.dataCategoriesAffected, [])), now(), req.params.id
  );
  audit({ action: "UPDATE", entityType: "BREACH", entityId: req.params.id, module: "BREACH", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM breaches WHERE id = ?`).get(req.params.id)));
});

/* Reports */
router.get("/:id/reports", requirePermission("BREACH:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM breach_reports WHERE incidentId = ? ORDER BY createdAt DESC`).all(req.params.id));
});

function buildReportContent(b, type) {
  const cats = parseJson(b.dataCategoriesAffected, []).join(", ");
  if (type === "CERT_IN") {
    return `CERT-In INCIDENT REPORT\nIncident: ${b.title}\nSeverity: ${b.severity}\nDetected: ${b.detectedAt}\nDescription: ${b.description}\nAffected (est.): ${b.estimatedAffectedCount}\nData categories: ${cats}\nReported under CERT-In Directions (6-hour requirement).`;
  }
  if (type === "DPB") {
    return `DATA PROTECTION BOARD INTIMATION (DPDP Act 2023)\nIncident: ${b.title}\nNature & extent: ${b.description}\nAffected Data Principals: ${b.affectedDpCount || b.estimatedAffectedCount}\nData categories: ${cats}\nRemediation: ${b.remediationNotes ?? "In progress"}\nRoot cause: ${b.rootCause ?? "Under investigation"}`;
  }
  return `INTERNAL INCIDENT REPORT\n${b.title}\n${b.description}`;
}

function generateReport(req, res, type) {
  const b = db.prepare(`SELECT * FROM breaches WHERE id = ?`).get(req.params.id);
  if (!b) return fail(res, "Breach not found.", 404);
  const id = uuid();
  const content = buildReportContent(b, type);
  db.prepare(`INSERT INTO breach_reports (id, incidentId, reportType, status, content, createdAt) VALUES (?,?,?,?,?,?)`).run(id, b.id, type, "DRAFT", content, now());
  if (type === "CERT_IN") db.prepare(`UPDATE breaches SET reportedCertInAt=?, updatedAt=? WHERE id=?`).run(now(), now(), b.id);
  if (type === "DPB") db.prepare(`UPDATE breaches SET reportedDpbAt=?, updatedAt=? WHERE id=?`).run(now(), now(), b.id);
  audit({ action: "GENERATE_REPORT", entityType: "BREACH", entityId: b.id, module: "BREACH", performedBy: req.user.username, ipAddress: req.ip, details: type });
  return ok(res, db.prepare(`SELECT * FROM breach_reports WHERE id = ?`).get(id), 201);
}

router.post("/:id/reports/cert-in", requirePermission("BREACH:CREATE"), (req, res) => generateReport(req, res, "CERT_IN"));
router.post("/:id/reports/dpb", requirePermission("BREACH:CREATE"), (req, res) => generateReport(req, res, "DPB"));

router.post("/:id/reports/:reportId/submit", requirePermission("BREACH:UPDATE"), (req, res) => {
  const r = db.prepare(`SELECT * FROM breach_reports WHERE id = ? AND incidentId = ?`).get(req.params.reportId, req.params.id);
  if (!r) return fail(res, "Report not found.", 404);
  db.prepare(`UPDATE breach_reports SET status='SUBMITTED', submittedAt=? WHERE id=?`).run(now(), r.id);
  audit({ action: "SUBMIT_REPORT", entityType: "BREACH", entityId: req.params.id, module: "BREACH", performedBy: req.user.username, ipAddress: req.ip, details: r.reportType });
  return ok(res, db.prepare(`SELECT * FROM breach_reports WHERE id = ?`).get(r.id));
});

/**
 * Notify affected data-principal cohort (RFP §9.C — bulk/cohort breach notice).
 * Simulates dispatch to the affected count via the BREACH_NOTIFICATION template.
 */
router.post("/:id/notify-cohort", requirePermission("BREACH:UPDATE"), (req, res) => {
  const b = db.prepare(`SELECT * FROM breaches WHERE id = ?`).get(req.params.id);
  if (!b) return fail(res, "Breach not found.", 404);
  const channel = req.body?.channel ?? "SMS";
  const cohortName = req.body?.cohortName ?? "All affected data principals";
  const count = b.affectedDpCount || b.estimatedAffectedCount || 0;
  const id = uuid();
  db.prepare(`INSERT INTO breach_notifications (id, incidentId, cohortName, channel, recipientCount, message, sentAt) VALUES (?,?,?,?,?,?,?)`)
    .run(id, b.id, cohortName, channel, count, req.body?.message ?? "Security incident notification", now());
  dispatchForEvent("BREACH_NOTIFICATION", { dpName: "Customer", incident: b.title }, { entityType: "BREACH", entityId: b.id });
  audit({ action: "NOTIFY_COHORT", entityType: "BREACH", entityId: b.id, module: "BREACH", performedBy: req.user.username, ipAddress: req.ip, details: `${count} via ${channel}` });
  return ok(res, { id, cohortName, channel, recipientCount: count, sentAt: now() }, 201);
});

router.get("/:id/notifications", requirePermission("BREACH:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM breach_notifications WHERE incidentId = ? ORDER BY sentAt DESC`).all(req.params.id));
});

export default router;
