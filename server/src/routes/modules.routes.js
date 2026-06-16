import { Router } from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import multer from "multer";
import { db } from "../db.js";
import { ok, fail, page } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, parseJson, matches } from "../lib/util.js";
import { makeCrudRouter } from "../lib/crud.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** On-disk location for uploaded legal documents, served statically at /uploads. */
export const UPLOAD_ROOT = path.join(__dirname, "..", "..", "uploads");

/* ===================== RoPA (Records of Processing Activities) ===================== */
export const ropaRouter = makeCrudRouter({
  table: "ropa", module: "RoPA",
  columns: ["id", "name", "department", "purpose", "legalBasis", "dataCategories", "dataSubjects", "recipients", "systemOfRecord", "retentionPeriod", "crossBorderTransfer", "securityMeasures", "dpoReviewed", "status", "createdAt", "updatedAt"],
  jsonFields: ["dataCategories", "dataSubjects", "recipients"],
  searchFields: ["name", "department", "purpose"],
  transform: (r) => ({ ...r, crossBorderTransfer: !!r.crossBorderTransfer, dpoReviewed: !!r.dpoReviewed }),
});

/* ===================== Vendor Risk Management ===================== */
export const vendorRouter = makeCrudRouter({
  table: "vendors", module: "VENDOR",
  columns: ["id", "name", "category", "contactEmail", "dataShared", "processingLocation", "dpaSigned", "riskLevel", "riskScore", "lastAssessedAt", "status", "notes", "createdAt", "updatedAt"],
  jsonFields: ["dataShared"],
  searchFields: ["name", "category"],
  transform: (r) => ({ ...r, dpaSigned: !!r.dpaSigned }),
});

/* ===================== Privacy by Design requests ===================== */
export const pbdRouter = makeCrudRouter({
  table: "pbd_requests", module: "PBD",
  columns: ["id", "title", "requestedBy", "application", "changeDescription", "personalDataImpact", "status", "privacyReview", "reviewedBy", "riskLevel", "createdAt", "updatedAt"],
  searchFields: ["title", "application", "requestedBy"],
});

/* ===================== Research Repository ===================== */
export const researchRouter = makeCrudRouter({
  table: "research_docs", module: "RESEARCH",
  columns: ["id", "title", "category", "jurisdiction", "summary", "content", "sourceUrl", "tags", "effectiveDate", "fileUrl", "fileName", "fileSize", "fileType", "createdAt", "updatedAt"],
  jsonFields: ["tags"],
  searchFields: ["title", "summary", "content", "jurisdiction"],
});

/* ---- File upload for legal documents (PDF/DOC/etc.) attached to research docs ---- */
const RESEARCH_UPLOAD_DIR = path.join(UPLOAD_ROOT, "research");
fs.mkdirSync(RESEARCH_UPLOAD_DIR, { recursive: true });

const ALLOWED_DOC_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
  "application/rtf",
  "image/png",
  "image/jpeg",
]);
const ALLOWED_EXTS = new Set([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".txt", ".csv", ".rtf", ".png", ".jpg", ".jpeg"]);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, RESEARCH_UPLOAD_DIR),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uuid()}${ext}`);
    },
  }),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_DOC_TYPES.has(file.mimetype) || ALLOWED_EXTS.has(ext)) cb(null, true);
    else cb(new Error("Unsupported file type. Allowed: PDF, Word, Excel, text, CSV, RTF, PNG, JPG."));
  },
});

researchRouter.post(
  "/upload",
  requirePermission("RESEARCH:CREATE"),
  (req, res) => {
    upload.single("file")(req, res, (err) => {
      if (err) return fail(res, err instanceof Error ? err.message : "Upload failed.", 400);
      if (!req.file) return fail(res, "No file provided. Send a multipart field named 'file'.", 400);
      const fileUrl = `/uploads/research/${req.file.filename}`;
      audit({ action: "UPLOAD", entityType: "RESEARCH", entityId: req.file.filename, module: "RESEARCH", performedBy: req.user.username, ipAddress: req.ip, details: req.file.originalname });
      return ok(res, {
        fileUrl,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        fileType: req.file.mimetype,
      }, 201);
    });
  },
);

/* ===================== Data Mapping ===================== */
export const dataMapRouter = makeCrudRouter({
  table: "data_map", module: "DATAMAP",
  columns: ["id", "systemName", "dataElement", "dataCategory", "sensitivity", "purpose", "legalBasis", "retentionPeriodDays", "systemOfRecord", "discoveredBy", "createdAt", "updatedAt"],
  searchFields: ["systemName", "dataElement", "dataCategory", "purpose"],
});

/* ===================== Assessments (PIA + DPIA) ===================== */
export const assessmentRouter = Router();
assessmentRouter.use(authenticate);

/** Derive a risk score (0-100) and level from the assessment's questionnaire answers. */
function scoreAssessment(answers) {
  if (!Array.isArray(answers) || !answers.length) return { riskScore: 0, riskLevel: "LOW" };
  // Each answer: { weight (1-5), value (0-5 risk) }
  let score = 0, maxScore = 0;
  for (const a of answers) {
    const w = Number(a.weight ?? 1);
    const v = Number(a.value ?? 0);
    score += w * v;
    maxScore += w * 5;
  }
  const pct = maxScore ? Math.round((score / maxScore) * 100) : 0;
  const level = pct >= 70 ? "CRITICAL" : pct >= 50 ? "HIGH" : pct >= 25 ? "MEDIUM" : "LOW";
  return { riskScore: pct, riskLevel: level };
}

function hydrateAssessment(a) {
  if (!a) return a;
  return { ...a, answers: parseJson(a.answers, []), documents: parseJson(a.documents, []) };
}

assessmentRouter.get("/", requirePermission("ASSESSMENT:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM assessments`).all();
  const { kind, status, riskLevel, query } = req.query;
  if (kind) rows = rows.filter((r) => r.kind === kind);
  if (status) rows = rows.filter((r) => r.status === status);
  if (riskLevel) rows = rows.filter((r) => r.riskLevel === riskLevel);
  if (query) rows = rows.filter((r) => matches(r.title, query) || matches(r.assetOrProject, query) || matches(r.department, query));
  const { slice, total } = paginate(rows.map(hydrateAssessment), { ...pp, sort: pp.sort ?? "createdAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

assessmentRouter.get("/dashboard", requirePermission("ASSESSMENT:VIEW"), (req, res) => {
  const all = db.prepare(`SELECT * FROM assessments`).all();
  const byStatus = {}, byRisk = {}, byKind = {};
  for (const a of all) {
    byStatus[a.status] = (byStatus[a.status] ?? 0) + 1;
    byRisk[a.riskLevel] = (byRisk[a.riskLevel] ?? 0) + 1;
    byKind[a.kind] = (byKind[a.kind] ?? 0) + 1;
  }
  const overdue = all.filter((a) => a.dueDate && a.dueDate < now() && !["COMPLETED", "APPROVED"].includes(a.status)).length;
  return ok(res, { total: all.length, byStatus, byRisk, byKind, overdue });
});

assessmentRouter.get("/:id", requirePermission("ASSESSMENT:VIEW"), (req, res) => {
  const a = db.prepare(`SELECT * FROM assessments WHERE id = ?`).get(req.params.id);
  if (!a) return fail(res, "Assessment not found.", 404);
  return ok(res, hydrateAssessment(a));
});

assessmentRouter.post("/", requirePermission("ASSESSMENT:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.title) return fail(res, "title is required.", 400);
  const { riskScore, riskLevel } = scoreAssessment(b.answers);
  const id = uuid();
  const t = now();
  db.prepare(`INSERT INTO assessments (id, kind, title, description, assetOrProject, department, thirdPartiesInvolved, assignedTo, reviewedBy, status, riskScore, riskLevel, answers, mitigations, documents, dueDate, createdAt, updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, b.kind ?? "PIA", b.title, b.description ?? "", b.assetOrProject ?? "", b.department ?? "", b.thirdPartiesInvolved ?? "",
    b.assignedTo ?? null, b.reviewedBy ?? null, b.status ?? "DRAFT", riskScore, riskLevel,
    JSON.stringify(b.answers ?? []), b.mitigations ?? "", JSON.stringify(b.documents ?? []), b.dueDate ?? null, t, t
  );
  audit({ action: "CREATE", entityType: "ASSESSMENT", entityId: id, module: "ASSESSMENT", performedBy: req.user.username, ipAddress: req.ip, details: `${b.kind ?? "PIA"} risk ${riskLevel}` });
  return ok(res, hydrateAssessment(db.prepare(`SELECT * FROM assessments WHERE id = ?`).get(id)), 201);
});

assessmentRouter.put("/:id", requirePermission("ASSESSMENT:UPDATE"), (req, res) => {
  const a = db.prepare(`SELECT * FROM assessments WHERE id = ?`).get(req.params.id);
  if (!a) return fail(res, "Assessment not found.", 404);
  const b = req.body ?? {};
  const answers = b.answers ?? parseJson(a.answers, []);
  const { riskScore, riskLevel } = scoreAssessment(answers);
  db.prepare(`UPDATE assessments SET title=?, description=?, assetOrProject=?, department=?, thirdPartiesInvolved=?, assignedTo=?, reviewedBy=?, status=?, riskScore=?, riskLevel=?, answers=?, mitigations=?, documents=?, dueDate=?, updatedAt=? WHERE id=?`).run(
    b.title ?? a.title, b.description ?? a.description, b.assetOrProject ?? a.assetOrProject, b.department ?? a.department,
    b.thirdPartiesInvolved ?? a.thirdPartiesInvolved, b.assignedTo ?? a.assignedTo, b.reviewedBy ?? a.reviewedBy,
    b.status ?? a.status, riskScore, riskLevel, JSON.stringify(answers), b.mitigations ?? a.mitigations,
    JSON.stringify(b.documents ?? parseJson(a.documents, [])), b.dueDate ?? a.dueDate, now(), req.params.id
  );
  audit({ action: "UPDATE", entityType: "ASSESSMENT", entityId: req.params.id, module: "ASSESSMENT", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrateAssessment(db.prepare(`SELECT * FROM assessments WHERE id = ?`).get(req.params.id)));
});

assessmentRouter.delete("/:id", requirePermission("ASSESSMENT:DELETE"), (req, res) => {
  if (!db.prepare(`SELECT 1 FROM assessments WHERE id = ?`).get(req.params.id)) return fail(res, "Assessment not found.", 404);
  db.prepare(`DELETE FROM assessments WHERE id = ?`).run(req.params.id);
  audit({ action: "DELETE", entityType: "ASSESSMENT", entityId: req.params.id, module: "ASSESSMENT", performedBy: req.user.username, ipAddress: req.ip });
  return res.status(204).end();
});

/** Standard DPIA/PIA questionnaire template (used by the frontend to render the form). */
assessmentRouter.get("/meta/template", requirePermission("ASSESSMENT:VIEW"), (req, res) => {
  return ok(res, {
    questions: [
      { id: "q1", text: "Does the processing involve sensitive personal data (Aadhaar, financial, biometric)?", weight: 5 },
      { id: "q2", text: "Are third parties / processors involved in the processing?", weight: 4 },
      { id: "q3", text: "Is data transferred outside India?", weight: 5 },
      { id: "q4", text: "Does it involve large-scale or systematic monitoring?", weight: 4 },
      { id: "q5", text: "Are children's or vulnerable persons' data processed?", weight: 5 },
      { id: "q6", text: "Is automated decision-making / profiling used?", weight: 3 },
      { id: "q7", text: "Is the retention period clearly defined and minimal?", weight: 2 },
      { id: "q8", text: "Are encryption and access controls in place?", weight: 3 },
    ],
    valueScale: [
      { value: 0, label: "No risk / fully mitigated" },
      { value: 2, label: "Low risk" },
      { value: 3, label: "Medium risk" },
      { value: 5, label: "High risk / not mitigated" },
    ],
  });
});

/* ===================== Data Discovery & Classification (simulated AI/ML scan) ===================== */
export const discoveryRouter = Router();
discoveryRouter.use(authenticate);

discoveryRouter.get("/scans", requirePermission("DATAMAP:VIEW"), (req, res) => {
  const rows = db.prepare(`SELECT * FROM discovery_scans ORDER BY startedAt DESC`).all().map((s) => ({ ...s, findings: parseJson(s.findings, []) }));
  return ok(res, rows);
});

discoveryRouter.post("/scan", requirePermission("DATAMAP:CREATE"), (req, res) => {
  const systemName = req.body?.systemName;
  if (!systemName) return fail(res, "systemName is required.", 400);
  // Simulated classifier output — what an AI/ML scanner would surface per system.
  const CATALOG = {
    "Finacle CBS": [
      { dataElement: "Aadhaar Number", dataCategory: "Government ID", sensitivity: "HIGH" },
      { dataElement: "PAN Card", dataCategory: "Government ID", sensitivity: "HIGH" },
      { dataElement: "Account Balance", dataCategory: "Financial", sensitivity: "HIGH" },
      { dataElement: "Transaction History", dataCategory: "Financial", sensitivity: "MEDIUM" },
    ],
    "CRM": [
      { dataElement: "Email", dataCategory: "Contact", sensitivity: "MEDIUM" },
      { dataElement: "Phone Number", dataCategory: "Contact", sensitivity: "MEDIUM" },
      { dataElement: "Marketing Preferences", dataCategory: "Behavioural", sensitivity: "LOW" },
    ],
    "HRMS": [
      { dataElement: "Salary", dataCategory: "Financial", sensitivity: "HIGH" },
      { dataElement: "Performance Reviews", dataCategory: "Employment", sensitivity: "MEDIUM" },
    ],
  };
  const findings = CATALOG[systemName] ?? [
    { dataElement: "Full Name", dataCategory: "Identity", sensitivity: "MEDIUM" },
    { dataElement: "Address", dataCategory: "Contact", sensitivity: "MEDIUM" },
  ];
  const id = uuid();
  const t = now();
  const sensitiveFound = findings.filter((f) => f.sensitivity === "HIGH").length;
  db.prepare(`INSERT INTO discovery_scans (id, systemName, status, elementsFound, sensitiveFound, findings, startedAt, completedAt) VALUES (?,?,?,?,?,?,?,?)`)
    .run(id, systemName, "COMPLETED", findings.length, sensitiveFound, JSON.stringify(findings), t, t);
  // Auto-populate the data map from discovery findings.
  const insertMap = db.prepare(`INSERT INTO data_map (id, systemName, dataElement, dataCategory, sensitivity, purpose, legalBasis, retentionPeriodDays, systemOfRecord, discoveredBy, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  const tx = db.transaction(() => {
    for (const f of findings) {
      const exists = db.prepare(`SELECT 1 FROM data_map WHERE systemName = ? AND dataElement = ?`).get(systemName, f.dataElement);
      if (!exists) insertMap.run(uuid(), systemName, f.dataElement, f.dataCategory, f.sensitivity, "To be classified", "CONSENT", 365, systemName, "DISCOVERY", t, t);
    }
  });
  tx();
  audit({ action: "SCAN", entityType: "DISCOVERY", entityId: id, module: "DATAMAP", performedBy: req.user.username, ipAddress: req.ip, details: `${systemName}: ${findings.length} elements` });
  return ok(res, { id, systemName, elementsFound: findings.length, sensitiveFound, findings }, 201);
});

/* ===================== Integration Connectors (stubs) ===================== */
export const integrationRouter = Router();
integrationRouter.use(authenticate);

function hydrateConn(c) {
  return { ...c, config: parseJson(c.config, {}) };
}

integrationRouter.get("/", requirePermission("INTEGRATION:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM integration_connectors ORDER BY name`).all().map(hydrateConn));
});

integrationRouter.get("/:key", requirePermission("INTEGRATION:VIEW"), (req, res) => {
  const c = db.prepare(`SELECT * FROM integration_connectors WHERE key = ?`).get(req.params.key);
  if (!c) return fail(res, "Connector not found.", 404);
  return ok(res, hydrateConn(c));
});

integrationRouter.put("/:key", requirePermission("INTEGRATION:UPDATE"), (req, res) => {
  const c = db.prepare(`SELECT * FROM integration_connectors WHERE key = ?`).get(req.params.key);
  if (!c) return fail(res, "Connector not found.", 404);
  const b = req.body ?? {};
  db.prepare(`UPDATE integration_connectors SET status=?, config=?, updatedAt=? WHERE key=?`).run(
    b.status ?? c.status, JSON.stringify(b.config ?? parseJson(c.config, {})), now(), req.params.key
  );
  audit({ action: "UPDATE", entityType: "INTEGRATION", entityId: req.params.key, module: "INTEGRATION", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrateConn(db.prepare(`SELECT * FROM integration_connectors WHERE key = ?`).get(req.params.key)));
});

/**
 * Simulated connector test/sync. Real integrations require sandbox credentials
 * and contracts (Finacle/Aadhaar/AA/NPCI); this returns a representative
 * success response and marks the connector CONNECTED so the flow is testable.
 */
integrationRouter.post("/:key/test", requirePermission("INTEGRATION:UPDATE"), (req, res) => {
  const c = db.prepare(`SELECT * FROM integration_connectors WHERE key = ?`).get(req.params.key);
  if (!c) return fail(res, "Connector not found.", 404);
  db.prepare(`UPDATE integration_connectors SET status='CONNECTED', lastSyncAt=?, updatedAt=? WHERE key=?`).run(now(), now(), req.params.key);
  audit({ action: "TEST_CONNECTION", entityType: "INTEGRATION", entityId: req.params.key, module: "INTEGRATION", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, {
    key: c.key, status: "CONNECTED", simulated: true,
    message: `Simulated handshake with ${c.name} succeeded. (Live integration requires sandbox credentials & data-sharing agreement.)`,
    latencyMs: 42, testedAt: now(),
  });
});

/* ===================== Permissions catalogue ===================== */
export const permissionsRouter = Router();
permissionsRouter.use(authenticate);
permissionsRouter.get("/", requirePermission("USERS:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM permissions ORDER BY module, code`).all());
});
