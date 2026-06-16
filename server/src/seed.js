import crypto from "crypto";
import { db, initSchema } from "./db.js";
import { hashPassword } from "./lib/auth.js";
import { uuid, now } from "./lib/util.js";

const MODULES = ["CONSENT", "PURPOSE", "NOTICE", "COOKIE", "RIGHTS", "GRIEVANCE", "BREACH", "AUDIT", "SETTINGS", "USERS", "RoPA", "ASSESSMENT", "VENDOR", "PBD", "RESEARCH", "DATAMAP", "INTEGRATION"];
const ACTIONS = ["VIEW", "CREATE", "UPDATE", "DELETE", "EXPORT"];

/** Built-in roles → which permission codes (module:action) they grant. */
const ROLE_DEFS = {
  SUPER_ADMIN: { description: "Full system access", isSystem: 1, codes: "*" },
  DPO: {
    description: "Data Protection Officer — full privacy operations",
    isSystem: 1,
    codes: MODULES.flatMap((m) => ACTIONS.map((a) => `${m}:${a}`)).filter((c) => !c.startsWith("USERS:DELETE") && !c.startsWith("SETTINGS:DELETE")),
  },
  PRIVACY_STEWARD: {
    description: "Privacy Steward — branch/vertical privacy operations",
    isSystem: 1,
    codes: ["CONSENT", "RIGHTS", "GRIEVANCE", "NOTICE", "ASSESSMENT", "RoPA", "PBD"].flatMap((m) => ["VIEW", "CREATE", "UPDATE"].map((a) => `${m}:${a}`)),
  },
  PRIVACY_CURATOR: {
    description: "Privacy Curator — authors assessments & notices",
    isSystem: 1,
    codes: ["ASSESSMENT", "NOTICE", "RoPA", "RESEARCH", "DATAMAP"].flatMap((m) => ["VIEW", "CREATE", "UPDATE"].map((a) => `${m}:${a}`)),
  },
  DATA_CURATOR: {
    description: "Data Curator — data mapping & discovery",
    isSystem: 1,
    codes: ["DATAMAP", "RoPA", "ASSESSMENT"].flatMap((m) => ["VIEW", "CREATE", "UPDATE"].map((a) => `${m}:${a}`)),
  },
  PRIVACY_READER: {
    description: "Privacy Reader — read-only across modules",
    isSystem: 1,
    codes: MODULES.map((m) => `${m}:VIEW`),
  },
  AUDITOR: {
    description: "Auditor — read + export everything",
    isSystem: 1,
    codes: MODULES.flatMap((m) => [`${m}:VIEW`, `${m}:EXPORT`]),
  },
};

function seedPermissions() {
  const existing = db.prepare(`SELECT COUNT(*) c FROM permissions`).get().c;
  if (existing > 0) return;
  const stmt = db.prepare(`INSERT INTO permissions (id, code, name, description, module) VALUES (?,?,?,?,?)`);
  const tx = db.transaction(() => {
    for (const m of MODULES) {
      for (const a of ACTIONS) {
        stmt.run(uuid(), `${m}:${a}`, `${a} ${m}`, `${a} access for ${m} module`, m);
      }
    }
  });
  tx();
}

function codeToIds(codes) {
  if (codes === "*") return [];
  const all = db.prepare(`SELECT id, code FROM permissions`).all();
  const map = new Map(all.map((p) => [p.code, p.id]));
  return codes.map((c) => map.get(c)).filter(Boolean);
}

function seedRoles() {
  const existing = db.prepare(`SELECT COUNT(*) c FROM roles`).get().c;
  if (existing > 0) return;
  const stmt = db.prepare(`INSERT INTO roles (id, name, description, permissionIds, isSystem, createdAt) VALUES (?,?,?,?,?,?)`);
  const tx = db.transaction(() => {
    for (const [name, def] of Object.entries(ROLE_DEFS)) {
      const ids = def.codes === "*" ? [] : codeToIds(def.codes);
      stmt.run(uuid(), name, def.description, JSON.stringify(ids), def.isSystem, now());
    }
  });
  tx();
}

function seedUsers() {
  const existing = db.prepare(`SELECT COUNT(*) c FROM users`).get().c;
  if (existing > 0) return;
  const stmt = db.prepare(`INSERT INTO users (id, username, email, firstName, lastName, passwordHash, role, status, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const users = [
    ["admin", "admin@kscb.org", "System", "Administrator", "admin123", "SUPER_ADMIN"],
    ["dpo", "dpo@kscb.org", "Priya", "Nair", "dpo12345", "DPO"],
    ["steward", "steward@kscb.org", "Rahul", "Menon", "steward123", "PRIVACY_STEWARD"],
    ["auditor", "auditor@kscb.org", "Anjali", "Pillai", "auditor123", "AUDITOR"],
    ["reader", "reader@kscb.org", "Suresh", "Kumar", "reader123", "PRIVACY_READER"],
  ];
  const tx = db.transaction(() => {
    for (const [username, email, fn, ln, pw, role] of users) {
      stmt.run(uuid(), username, email, fn, ln, hashPassword(pw), role, "ACTIVE", t, t);
    }
  });
  tx();
}

function seedSettings() {
  const existing = db.prepare(`SELECT COUNT(*) c FROM settings`).get().c;
  if (existing > 0) return;
  const stmt = db.prepare(`INSERT INTO settings (key, value) VALUES (?,?)`);
  const tx = db.transaction(() => {
    stmt.run("organization", JSON.stringify({
      orgName: "Kerala State Cooperative Bank", orgLogo: "", orgDomain: "keralabank.com",
      dpoName: "Priya Nair", dpoEmail: "dpo@kscb.org", address: "Thiruvananthapuram, Kerala",
      country: "India", dataRetentionDays: 1825, defaultLanguage: "en",
    }));
    stmt.run("security", JSON.stringify({
      sessionTimeoutMinutes: 30, maxLoginAttempts: 5, mfaEnabled: true,
      passwordMinLength: 8, passwordRequireUppercase: true, passwordRequireNumbers: true,
      passwordRequireSpecial: true, ipWhitelistEnabled: false, ipWhitelist: [],
    }));
    stmt.run("notifications", JSON.stringify({
      emailEnabled: true, smsEnabled: true, webhookEnabled: false, webhookUrl: "",
      notifyOnConsentChange: true, notifyOnRightsRequest: true, notifyOnGrievance: true,
      notifyOnBreach: true, dailyDigestEnabled: false, dailyDigestTime: "09:00",
    }));
  });
  tx();
}

function seedPurposes() {
  if (db.prepare(`SELECT COUNT(*) c FROM purposes`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO purposes (id, code, name, description, detailedDescription, legalBasis, dataCategories, retentionPeriodDays, active, parentPurposeId, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["KYC", "KYC Verification", "Identity verification for account opening", "Collection of Aadhaar/PAN for mandatory KYC under RBI norms.", "LEGAL_OBLIGATION", ["Aadhaar Number", "PAN Card", "Address", "Photograph"], 3650],
    ["ACCOUNT_MGMT", "Account Management", "Operating your bank account", "Processing transactions and maintaining account records.", "CONTRACT", ["Account Number", "Transaction History", "Balance"], 3650],
    ["MARKETING", "Marketing Communications", "Promotional offers via SMS/email", "Sending offers about loans, deposits and cards.", "CONSENT", ["Phone Number", "Email"], 730],
    ["CREDIT_SCORING", "Credit Assessment", "Loan eligibility evaluation", "Sharing data with credit bureaus for loan decisions.", "CONSENT", ["Credit Score", "Income Details", "Loan Details"], 1825],
    ["ANALYTICS", "Service Analytics", "Improving banking services", "Aggregated analysis of usage patterns.", "LEGITIMATE_INTEREST", ["Transaction History"], 365],
  ];
  const tx = db.transaction(() => {
    for (const [code, name, desc, detail, basis, cats, ret] of rows) {
      stmt.run(uuid(), code, name, desc, detail, basis, JSON.stringify(cats), ret, 1, null, t, t);
    }
  });
  tx();
}

function seedDataPrincipals() {
  if (db.prepare(`SELECT COUNT(*) c FROM data_principals`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO data_principals (id, ucicId, name, email, phone, dateOfBirth, isMinor, preferredLanguage, active, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["9876543210", "Anil Varghese", "anil@example.com", "9876543210", "1985-03-12", 0, "ml"],
    ["9876543211", "Meera Krishnan", "meera@example.com", "9876543211", "1990-07-22", 0, "en"],
    ["9876543212", "Joseph Thomas", "joseph@example.com", "9876543212", "1978-11-05", 0, "en"],
    ["9876543213", "Lakshmi Pillai", "lakshmi@example.com", "9876543213", "2009-01-15", 1, "ml"],
  ];
  const tx = db.transaction(() => {
    for (const [ucic, name, email, phone, dob, minor, lang] of rows) {
      stmt.run(uuid(), ucic, name, email, phone, dob, minor, lang, 1, t, t);
    }
  });
  tx();
}

function seedNotificationTemplates() {
  if (db.prepare(`SELECT COUNT(*) c FROM notification_templates`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO notification_templates (id, eventType, channel, language, subject, body, active, priority, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["CONSENT_GRANTED", "EMAIL", "en", "Consent Confirmation", "Dear {dpName}, your consent for {purposeName} has been recorded by {bankName} on {date}.", "MEDIUM"],
    ["CONSENT_WITHDRAWN", "SMS", "en", "Consent Withdrawn", "Dear {dpName}, your consent for {purposeName} has been withdrawn.", "HIGH"],
    ["RIGHTS_REQUEST_RECEIVED", "EMAIL", "en", "Request Received", "Dear {dpName}, we have received your data rights request {referenceId}.", "MEDIUM"],
    ["GRIEVANCE_RECEIVED", "EMAIL", "en", "Grievance Logged", "Dear {dpName}, your grievance {ticketId} has been logged.", "HIGH"],
    ["BREACH_NOTIFICATION", "SMS", "en", "Security Notice", "Dear {dpName}, we are writing to inform you of a data security incident. Please review the details we have sent.", "CRITICAL"],
  ];
  const tx = db.transaction(() => {
    for (const [evt, ch, lang, subj, body, pri] of rows) {
      stmt.run(uuid(), evt, ch, lang, subj, body, 1, pri, t, t);
    }
  });
  tx();
}

function hoursFromNow(h) {
  return new Date(Date.now() + h * 3600 * 1000).toISOString();
}
function daysAgo(d) {
  return new Date(Date.now() - d * 86400 * 1000).toISOString();
}

function seedBreaches() {
  if (db.prepare(`SELECT COUNT(*) c FROM breaches`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO breaches (id, title, description, severity, status, source, sourceType, detectedAt, certInDeadline, affectedDpCount, estimatedAffectedCount, dataCategoriesAffected, rootCause, investigationLead, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["Phishing email exposed staff credentials", "A targeted phishing campaign compromised two staff email accounts.", "HIGH", "INVESTIGATING", "SOC Alert", "Account Compromise", daysAgo(1), hoursFromNow(2), 0, 1200, ["Email", "Phone Number"], "Credential phishing", "Anjali Pillai"],
    ["Misconfigured S3 bucket", "A backup bucket was briefly publicly accessible.", "CRITICAL", "CONTAINED", "External Researcher", "Misconfiguration", daysAgo(3), daysAgo(2), 5400, 5400, ["Aadhaar Number", "PAN Card", "Account Number"], "IAM misconfiguration", "Rahul Menon"],
    ["Lost branch laptop", "An unencrypted laptop went missing from a branch.", "MEDIUM", "RESOLVED", "Branch Report", "Physical Breach", daysAgo(20), daysAgo(19), 320, 320, ["Full Name", "Address"], "Physical loss", "Priya Nair"],
  ];
  const tx = db.transaction(() => {
    // r = [title, description, severity, status, source, sourceType, detectedAt, certInDeadline, affectedDpCount, estimatedAffectedCount, dataCategoriesAffected[], rootCause, investigationLead]
    for (const r of rows) stmt.run(uuid(), r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], JSON.stringify(r[10]), r[11], r[12], t, t);
  });
  tx();
}

function seedRights() {
  if (db.prepare(`SELECT COUNT(*) c FROM rights_requests`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO rights_requests (id, dpId, dpName, type, status, description, referenceId, slaDeadline, channel, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["9876543210", "Anil Varghese", "ACCESS", "SUBMITTED", "Request copy of all personal data held.", "RR-0001", hoursFromNow(72 * 1)],
    ["9876543211", "Meera Krishnan", "ERASURE", "IN_PROGRESS", "Delete my marketing profile.", "RR-0002", hoursFromNow(48)],
    ["9876543212", "Joseph Thomas", "CORRECTION", "ESCALATED", "Update my registered address.", "RR-0003", daysAgo(1)],
  ];
  const tx = db.transaction(() => {
    for (const r of rows) stmt.run(uuid(), r[0], r[1], r[2], r[3], r[4], r[5], r[6], "PORTAL", t, t);
  });
  tx();
}

function seedGrievances() {
  if (db.prepare(`SELECT COUNT(*) c FROM grievances`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO grievances (id, dpId, dpName, category, description, status, priority, ticketId, slaDeadline, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["9876543210", "Anil Varghese", "Unsolicited Marketing", "I keep receiving SMS despite withdrawing consent.", "OPEN", "HIGH", "GRV-0001", hoursFromNow(48)],
    ["9876543212", "Joseph Thomas", "Data Accuracy", "My address is wrong in your records.", "IN_PROGRESS", "MEDIUM", "GRV-0002", hoursFromNow(24)],
  ];
  const tx = db.transaction(() => {
    for (const r of rows) stmt.run(uuid(), r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], t, t);
  });
  tx();
}

function seedIntegrations() {
  if (db.prepare(`SELECT COUNT(*) c FROM integration_connectors`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO integration_connectors (id, key, name, category, status, description, config, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["finacle_cbs", "Finacle 10.2.25 CBS", "Core Banking", "Customer profiles, accounts, transactions, consent enforcement."],
    ["aadhaar", "Aadhaar (UIDAI)", "Identity", "e-KYC / offline / XML / VID / QR verification on consent basis."],
    ["digilocker", "DigiLocker", "Documents", "Consent-driven document retrieval & verification."],
    ["account_aggregator", "Account Aggregator (RBI AA)", "Financial Data", "Consent-based financial data sharing & artefact storage."],
    ["npci", "NPCI (UPI/AEPS/BBPS/RuPay)", "Payments", "Consent-based data sharing across NPCI rails."],
    ["dms", "Document Management System", "Documents", "Tag & manage personal data within documents."],
    ["hrms", "HRMS", "Internal", "Employee personal data handling under DPDP."],
    ["soc_siem", "SOC / SIEM", "Security", "Breach alert ingestion & regulatory reporting."],
  ];
  const tx = db.transaction(() => {
    for (const [key, name, cat, desc] of rows) {
      stmt.run(uuid(), key, name, cat, "NOT_CONFIGURED", desc, "{}", t, t);
    }
  });
  tx();
}

function seedResearchDocs() {
  if (db.prepare(`SELECT COUNT(*) c FROM research_docs`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO research_docs (id, title, category, jurisdiction, summary, content, sourceUrl, tags, effectiveDate, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["Digital Personal Data Protection Act, 2023", "INDIA", "India", "India's primary data protection statute governing processing of digital personal data.", "Key provisions: consent (§6), notice (§5), rights of Data Principals (§§11-14), obligations of Data Fiduciaries (§8), children's data (§9), Data Protection Board, penalties.", "https://www.meity.gov.in/", ["DPDP", "consent", "rights"], "2023-08-11"],
    ["DPDP Rules, 2025 (Draft)", "INDIA", "India", "Operational rules under the DPDP Act covering notice, consent managers, breach timelines and retention.", "Covers breach notification timelines, consent manager registration, retention defaults, and Significant Data Fiduciary obligations.", "https://www.meity.gov.in/", ["DPDP", "rules", "breach"], "2025-01-01"],
    ["Information Technology Act, 2000", "INDIA", "India", "Foundational IT law including §43A and §72A on data protection.", "§43A reasonable security practices; §72A punishment for disclosure without consent.", "https://www.meity.gov.in/", ["IT Act", "security"], "2000-10-17"],
    ["SPDI Rules, 2011", "INDIA", "India", "Reasonable Security Practices and Sensitive Personal Data or Information Rules.", "Defines SPDI and reasonable security practices under §43A of the IT Act.", "https://www.meity.gov.in/", ["SPDI", "sensitive data"], "2011-04-11"],
    ["GDPR (EU) 2016/679", "INTERNATIONAL", "European Union", "EU General Data Protection Regulation — global benchmark for data protection.", "Lawful bases, data subject rights, DPIA, breach notification within 72 hours, cross-border transfer rules.", "https://gdpr.eu/", ["GDPR", "international"], "2018-05-25"],
  ];
  const tx = db.transaction(() => {
    for (const r of rows) stmt.run(uuid(), r[0], r[1], r[2], r[3], r[4], r[5], JSON.stringify(r[6]), r[7], t, t);
  });
  tx();
}

function seedRopaAndMap() {
  if (db.prepare(`SELECT COUNT(*) c FROM ropa`).get().c === 0) {
    const stmt = db.prepare(`INSERT INTO ropa (id, name, department, purpose, legalBasis, dataCategories, dataSubjects, recipients, systemOfRecord, retentionPeriod, crossBorderTransfer, securityMeasures, dpoReviewed, status, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const t = now();
    const rows = [
      ["Account Opening (KYC)", "Retail Banking", "Customer onboarding & statutory KYC", "LEGAL_OBLIGATION", ["Aadhaar Number", "PAN Card", "Photograph", "Address"], ["Customers"], ["UIDAI", "CKYCR"], "Finacle CBS", "10 years after account closure", 0, "Encryption at rest + RBAC", 1, "ACTIVE"],
      ["Loan Processing", "Credit", "Loan eligibility & disbursal", "CONTRACT", ["Income Details", "Credit Score", "Loan Details"], ["Borrowers"], ["Credit Bureaus"], "Loan Origination System", "5 years after closure", 0, "Encryption + access logging", 1, "ACTIVE"],
      ["Marketing Campaigns", "Marketing", "Promotional outreach", "CONSENT", ["Phone Number", "Email"], ["Customers", "Prospects"], ["SMS Gateway", "Email Provider"], "CRM", "2 years or until withdrawal", 0, "Pseudonymisation", 0, "ACTIVE"],
    ];
    const tx = db.transaction(() => {
      for (const r of rows) stmt.run(uuid(), r[0], r[1], r[2], r[3], JSON.stringify(r[4]), JSON.stringify(r[5]), JSON.stringify(r[6]), r[7], r[8], r[9], r[10], r[11], r[12], t, t);
    });
    tx();
  }
  if (db.prepare(`SELECT COUNT(*) c FROM data_map`).get().c === 0) {
    const stmt = db.prepare(`INSERT INTO data_map (id, systemName, dataElement, dataCategory, sensitivity, purpose, legalBasis, retentionPeriodDays, systemOfRecord, discoveredBy, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
    const t = now();
    const rows = [
      ["Finacle CBS", "Aadhaar Number", "Government ID", "HIGH", "KYC", "LEGAL_OBLIGATION", 3650, "Finacle CBS", "DISCOVERY"],
      ["Finacle CBS", "Account Balance", "Financial", "HIGH", "Account Management", "CONTRACT", 3650, "Finacle CBS", "DISCOVERY"],
      ["CRM", "Email", "Contact", "MEDIUM", "Marketing", "CONSENT", 730, "CRM", "DISCOVERY"],
      ["HRMS", "Salary", "Financial", "HIGH", "Payroll", "CONTRACT", 2555, "HRMS", "MANUAL"],
    ];
    const tx = db.transaction(() => {
      for (const r of rows) stmt.run(uuid(), r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], t, t);
    });
    tx();
  }
}

function seedVendors() {
  if (db.prepare(`SELECT COUNT(*) c FROM vendors`).get().c > 0) return;
  const stmt = db.prepare(`INSERT INTO vendors (id, name, category, contactEmail, dataShared, processingLocation, dpaSigned, riskLevel, riskScore, status, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  const t = now();
  const rows = [
    ["Gupshup (SMS Gateway)", "Communications", "support@gupshup.io", ["Phone Number"], "India", 1, "LOW", 20],
    ["AWS Mumbai", "Cloud Hosting", "support@aws.com", ["All categories"], "India", 1, "MEDIUM", 45],
    ["CIBIL", "Credit Bureau", "support@cibil.com", ["Credit Score", "Loan Details"], "India", 1, "HIGH", 70],
  ];
  const tx = db.transaction(() => {
    for (const r of rows) stmt.run(uuid(), r[0], r[1], r[2], JSON.stringify(r[3]), r[4], r[5], r[6], r[7], "ACTIVE", t, t);
  });
  tx();
}

/**
 * Demo consents + a nominee for data principal 9876543210 (Anil Varghese) so
 * the Data Principal portal has rich, realistic data to log into on first run.
 */
function artefactHashFor(c) {
  const canonical = JSON.stringify({
    dpUcicId: c.dpUcicId, purposeCode: c.purposeCode, consentModel: c.consentModel,
    status: c.status, grantedAt: c.grantedAt, version: c.version, granularPreferences: c.granularPreferences ?? null,
  });
  return "sha256:" + crypto.createHash("sha256").update(canonical).digest("hex");
}

function seedDemoConsentsAndNominees() {
  const dp = db.prepare(`SELECT * FROM data_principals WHERE ucicId = '9876543210'`).get();
  if (!dp) return;
  if (db.prepare(`SELECT COUNT(*) c FROM consents WHERE dpUcicId = ?`).get(dp.ucicId).c > 0) return;

  const t = now();
  const grantedAt = daysAgo(40);
  const insertConsent = db.prepare(`INSERT INTO consents (id, dpId, dpName, dpUcicId, purposeId, purposeCode, purposeName, consentModel, status, collectionMode, channel, grantedAt, expiresAt, withdrawnAt, withdrawalReason, version, granularPreferences, artefactHash, signatureStatus, createdAt, updatedAt)
    VALUES (@id,@dpId,@dpName,@dpUcicId,@purposeId,@purposeCode,@purposeName,@consentModel,@status,@collectionMode,@channel,@grantedAt,@expiresAt,@withdrawnAt,@withdrawalReason,@version,@granularPreferences,@artefactHash,@signatureStatus,@createdAt,@updatedAt)`);
  const insertVersion = db.prepare(`INSERT INTO consent_versions (id, consentId, version, status, changedBy, changeReason, granularPreferences, artefactHash, createdAt) VALUES (?,?,?,?,?,?,?,?,?)`);

  const plan = [
    { code: "KYC", status: "ACTIVE" },
    { code: "ACCOUNT_MGMT", status: "ACTIVE" },
    { code: "MARKETING", status: "WITHDRAWN" },
    { code: "ANALYTICS", status: "ACTIVE" },
  ];

  const tx = db.transaction(() => {
    for (const p of plan) {
      const purpose = db.prepare(`SELECT * FROM purposes WHERE code = ?`).get(p.code);
      if (!purpose) continue;
      const rec = {
        id: uuid(), dpId: dp.id, dpName: dp.name, dpUcicId: dp.ucicId,
        purposeId: purpose.id, purposeCode: purpose.code, purposeName: purpose.name,
        consentModel: "OPT_IN", status: p.status, collectionMode: "DIGITAL", channel: "MOBILE_APP",
        grantedAt, expiresAt: new Date(Date.parse(grantedAt) + purpose.retentionPeriodDays * 86400 * 1000).toISOString(),
        withdrawnAt: p.status === "WITHDRAWN" ? daysAgo(5) : null,
        withdrawalReason: p.status === "WITHDRAWN" ? "No longer wish to receive marketing" : null,
        version: p.status === "WITHDRAWN" ? 2 : 1, granularPreferences: null,
        artefactHash: null, signatureStatus: "VALID", createdAt: t, updatedAt: t,
      };
      rec.artefactHash = artefactHashFor(rec);
      insertConsent.run(rec);
      insertVersion.run(uuid(), rec.id, 1, "ACTIVE", "self", "Granted", null, rec.artefactHash, grantedAt);
      if (p.status === "WITHDRAWN") insertVersion.run(uuid(), rec.id, 2, "WITHDRAWN", "self", rec.withdrawalReason, null, rec.artefactHash, rec.withdrawnAt);
    }
    // A nominee (DPDP §14)
    db.prepare(`INSERT INTO nominees (id, dpId, dpName, nomineeName, nomineeRelation, nomineePhone, nomineeEmail, canAccess, canWithdraw, canErase, status, createdAt, updatedAt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      uuid(), dp.id, dp.name, "Susan Varghese", "Spouse", "9876543299", "susan@example.com", 1, 1, 0, "ACTIVE", t, t
    );
  });
  tx();
}

export function seedAll() {
  initSchema();
  seedPermissions();
  seedRoles();
  seedUsers();
  seedSettings();
  seedPurposes();
  seedDataPrincipals();
  seedNotificationTemplates();
  seedBreaches();
  seedRights();
  seedGrievances();
  seedIntegrations();
  seedResearchDocs();
  seedRopaAndMap();
  seedVendors();
  seedDemoConsentsAndNominees();
}

// Allow running directly: `npm run seed`
if (import.meta.url === `file://${process.argv[1]}`) {
  seedAll();
  console.log("✅ Database seeded.");
}
