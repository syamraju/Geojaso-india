import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DPCMS_DB_PATH ?? path.join(__dirname, "..", "dpcms.db");

/**
 * Single shared SQLite connection. WAL mode for concurrent reads.
 * better-sqlite3 is synchronous which keeps request handlers simple and
 * avoids race conditions on the immutable audit hash-chain.
 */
export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

/**
 * Schema. Every table maps 1:1 to a frontend entity. Field names match the
 * TypeScript interfaces exactly (camelCase) so the API can return rows as-is.
 * JSON-shaped fields are stored as TEXT and (de)serialized at the route layer.
 */
export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      firstName TEXT NOT NULL DEFAULT '',
      lastName TEXT NOT NULL DEFAULT '',
      passwordHash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'VIEWER',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      mfaEnabled INTEGER NOT NULL DEFAULT 0,
      mfaSecret TEXT,
      failedAttempts INTEGER NOT NULL DEFAULT 0,
      lastLogin TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      permissionIds TEXT NOT NULL DEFAULT '[]',
      isSystem INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS permissions (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      module TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS data_principals (
      id TEXT PRIMARY KEY,
      ucicId TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      dateOfBirth TEXT,
      isMinor INTEGER NOT NULL DEFAULT 0,
      guardianName TEXT,
      guardianRelation TEXT,
      guardianPhone TEXT,
      accessibilityNeeds TEXT,
      preferredLanguage TEXT NOT NULL DEFAULT 'en',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purposes (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      detailedDescription TEXT NOT NULL DEFAULT '',
      legalBasis TEXT NOT NULL DEFAULT 'CONSENT',
      dataCategories TEXT NOT NULL DEFAULT '[]',
      retentionPeriodDays INTEGER NOT NULL DEFAULT 365,
      active INTEGER NOT NULL DEFAULT 1,
      parentPurposeId TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS consents (
      id TEXT PRIMARY KEY,
      dpId TEXT NOT NULL,
      dpName TEXT NOT NULL,
      dpUcicId TEXT NOT NULL,
      purposeId TEXT NOT NULL,
      purposeCode TEXT NOT NULL,
      purposeName TEXT NOT NULL,
      consentModel TEXT NOT NULL DEFAULT 'OPT_IN',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      collectionMode TEXT NOT NULL DEFAULT 'DIGITAL',
      channel TEXT NOT NULL DEFAULT 'WEB',
      grantedAt TEXT NOT NULL,
      expiresAt TEXT,
      withdrawnAt TEXT,
      withdrawalReason TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      granularPreferences TEXT,
      artefactHash TEXT,
      signatureStatus TEXT,
      onBehalfOfMinor INTEGER NOT NULL DEFAULT 0,
      guardianName TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS consent_versions (
      id TEXT PRIMARY KEY,
      consentId TEXT NOT NULL,
      version INTEGER NOT NULL,
      status TEXT NOT NULL,
      changedBy TEXT NOT NULL,
      changeReason TEXT,
      granularPreferences TEXT,
      artefactHash TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS nominees (
      id TEXT PRIMARY KEY,
      dpId TEXT NOT NULL,
      dpName TEXT NOT NULL,
      nomineeName TEXT NOT NULL,
      nomineeRelation TEXT NOT NULL,
      nomineePhone TEXT,
      nomineeEmail TEXT,
      canAccess INTEGER NOT NULL DEFAULT 1,
      canWithdraw INTEGER NOT NULL DEFAULT 0,
      canErase INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      activatedReason TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notices (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'en',
      version INTEGER NOT NULL DEFAULT 1,
      isActive INTEGER NOT NULL DEFAULT 1,
      isTemplate INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      productType TEXT,
      journeyType TEXT,
      brandingConfig TEXT,
      purposeConfig TEXT,
      fieldsConfig TEXT,
      coverImageUrl TEXT,
      publishedAt TEXT,
      approvedBy TEXT,
      approvedAt TEXT,
      createdBy TEXT,
      updatedBy TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notice_consent_logs (
      id TEXT PRIMARY KEY,
      noticeId TEXT NOT NULL,
      noticeTitle TEXT NOT NULL,
      noticeCode TEXT NOT NULL,
      dpPhone TEXT NOT NULL,
      dpName TEXT NOT NULL,
      consentGiven INTEGER NOT NULL DEFAULT 1,
      acceptedPurposes TEXT NOT NULL DEFAULT '[]',
      rejectedPurposes TEXT NOT NULL DEFAULT '[]',
      collectedData TEXT,
      consentedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cookie_banners (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      domain TEXT NOT NULL,
      heading TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      policyUrl TEXT NOT NULL DEFAULT '',
      categories TEXT NOT NULL DEFAULT '[]',
      style TEXT NOT NULL DEFAULT '{}',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cookie_consent_logs (
      id TEXT PRIMARY KEY,
      bannerId TEXT NOT NULL,
      bannerName TEXT NOT NULL,
      domain TEXT NOT NULL,
      visitorId TEXT NOT NULL,
      ipHash TEXT NOT NULL,
      userAgent TEXT NOT NULL DEFAULT '',
      consentGiven INTEGER NOT NULL DEFAULT 1,
      acceptedCategories TEXT NOT NULL DEFAULT '[]',
      rejectedCategories TEXT NOT NULL DEFAULT '[]',
      consentedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scanned_cookies (
      id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'functional',
      provider TEXT,
      purpose TEXT,
      durationDays INTEGER,
      isThirdParty INTEGER NOT NULL DEFAULT 0,
      scannedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS breaches (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      severity TEXT NOT NULL DEFAULT 'MEDIUM',
      status TEXT NOT NULL DEFAULT 'DETECTED',
      source TEXT NOT NULL DEFAULT '',
      sourceType TEXT NOT NULL DEFAULT '',
      detectedAt TEXT NOT NULL,
      reportedCertInAt TEXT,
      reportedDpbAt TEXT,
      certInDeadline TEXT,
      dpbDeadline TEXT,
      affectedDpCount INTEGER NOT NULL DEFAULT 0,
      estimatedAffectedCount INTEGER NOT NULL DEFAULT 0,
      dataCategoriesAffected TEXT NOT NULL DEFAULT '[]',
      rootCause TEXT,
      remediationNotes TEXT,
      investigationLead TEXT,
      assignedTo TEXT,
      createdBy TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS breach_reports (
      id TEXT PRIMARY KEY,
      incidentId TEXT NOT NULL,
      reportType TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      content TEXT,
      submittedAt TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS breach_notifications (
      id TEXT PRIMARY KEY,
      incidentId TEXT NOT NULL,
      cohortName TEXT NOT NULL,
      channel TEXT NOT NULL,
      recipientCount INTEGER NOT NULL DEFAULT 0,
      message TEXT,
      sentAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rights_requests (
      id TEXT PRIMARY KEY,
      dpId TEXT NOT NULL,
      dpName TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SUBMITTED',
      description TEXT NOT NULL DEFAULT '',
      referenceId TEXT NOT NULL,
      slaDeadline TEXT NOT NULL,
      assignedTo TEXT,
      channel TEXT NOT NULL DEFAULT 'PORTAL',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rights_actions (
      id TEXT PRIMARY KEY,
      requestId TEXT NOT NULL,
      actorId TEXT NOT NULL,
      actorName TEXT NOT NULL,
      action TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grievances (
      id TEXT PRIMARY KEY,
      dpId TEXT NOT NULL,
      dpName TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'OPEN',
      priority TEXT NOT NULL DEFAULT 'MEDIUM',
      ticketId TEXT NOT NULL,
      slaDeadline TEXT NOT NULL,
      assignedTo TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grievance_messages (
      id TEXT PRIMARY KEY,
      grievanceId TEXT NOT NULL,
      senderRole TEXT NOT NULL,
      senderName TEXT NOT NULL,
      content TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notification_templates (
      id TEXT PRIMARY KEY,
      eventType TEXT NOT NULL,
      channel TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      subject TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      priority TEXT NOT NULL DEFAULT 'MEDIUM',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notification_dispatches (
      id TEXT PRIMARY KEY,
      eventType TEXT NOT NULL,
      channel TEXT NOT NULL,
      recipient TEXT NOT NULL,
      subject TEXT,
      body TEXT,
      status TEXT NOT NULL DEFAULT 'SENT',
      relatedEntityType TEXT,
      relatedEntityId TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ropa (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT '',
      purpose TEXT NOT NULL DEFAULT '',
      legalBasis TEXT NOT NULL DEFAULT 'CONSENT',
      dataCategories TEXT NOT NULL DEFAULT '[]',
      dataSubjects TEXT NOT NULL DEFAULT '[]',
      recipients TEXT NOT NULL DEFAULT '[]',
      systemOfRecord TEXT NOT NULL DEFAULT '',
      retentionPeriod TEXT NOT NULL DEFAULT '',
      crossBorderTransfer INTEGER NOT NULL DEFAULT 0,
      securityMeasures TEXT NOT NULL DEFAULT '',
      dpoReviewed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL DEFAULT 'PIA',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      assetOrProject TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      thirdPartiesInvolved TEXT NOT NULL DEFAULT '',
      assignedTo TEXT,
      reviewedBy TEXT,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      riskScore INTEGER NOT NULL DEFAULT 0,
      riskLevel TEXT NOT NULL DEFAULT 'LOW',
      answers TEXT NOT NULL DEFAULT '[]',
      mitigations TEXT NOT NULL DEFAULT '',
      documents TEXT NOT NULL DEFAULT '[]',
      dueDate TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      contactEmail TEXT,
      dataShared TEXT NOT NULL DEFAULT '[]',
      processingLocation TEXT NOT NULL DEFAULT 'India',
      dpaSigned INTEGER NOT NULL DEFAULT 0,
      riskLevel TEXT NOT NULL DEFAULT 'MEDIUM',
      riskScore INTEGER NOT NULL DEFAULT 0,
      lastAssessedAt TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      notes TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pbd_requests (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      requestedBy TEXT NOT NULL DEFAULT '',
      application TEXT NOT NULL DEFAULT '',
      changeDescription TEXT NOT NULL DEFAULT '',
      personalDataImpact TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'SUBMITTED',
      privacyReview TEXT,
      reviewedBy TEXT,
      riskLevel TEXT NOT NULL DEFAULT 'MEDIUM',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS research_docs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'INDIA',
      jurisdiction TEXT NOT NULL DEFAULT 'India',
      summary TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      sourceUrl TEXT,
      tags TEXT NOT NULL DEFAULT '[]',
      effectiveDate TEXT,
      fileUrl TEXT,
      fileName TEXT,
      fileSize INTEGER,
      fileType TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS data_map (
      id TEXT PRIMARY KEY,
      systemName TEXT NOT NULL,
      dataElement TEXT NOT NULL,
      dataCategory TEXT NOT NULL DEFAULT '',
      sensitivity TEXT NOT NULL DEFAULT 'MEDIUM',
      purpose TEXT NOT NULL DEFAULT '',
      legalBasis TEXT NOT NULL DEFAULT 'CONSENT',
      retentionPeriodDays INTEGER NOT NULL DEFAULT 365,
      systemOfRecord TEXT NOT NULL DEFAULT '',
      discoveredBy TEXT NOT NULL DEFAULT 'MANUAL',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS discovery_scans (
      id TEXT PRIMARY KEY,
      systemName TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'COMPLETED',
      elementsFound INTEGER NOT NULL DEFAULT 0,
      sensitiveFound INTEGER NOT NULL DEFAULT 0,
      findings TEXT NOT NULL DEFAULT '[]',
      startedAt TEXT NOT NULL,
      completedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS integration_connectors (
      id TEXT PRIMARY KEY,
      key TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'NOT_CONFIGURED',
      description TEXT NOT NULL DEFAULT '',
      lastSyncAt TEXT,
      config TEXT NOT NULL DEFAULT '{}',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    /* Append-only, hash-chained audit log. The 'hash' of each row depends on
       the previous row's hash, so any tampering with an earlier row breaks the
       chain and is detectable via the /api/audit/verify endpoint. */
    CREATE TABLE IF NOT EXISTS audit_log (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT UNIQUE NOT NULL,
      action TEXT NOT NULL,
      entityType TEXT NOT NULL,
      entityId TEXT NOT NULL DEFAULT '',
      module TEXT NOT NULL DEFAULT '',
      performedBy TEXT NOT NULL DEFAULT 'system',
      ipAddress TEXT NOT NULL DEFAULT '',
      details TEXT,
      prevHash TEXT NOT NULL DEFAULT '',
      hash TEXT NOT NULL,
      performedAt TEXT NOT NULL
    );

    /* One-time passwords for the Data Principal portal (phone login). */
    CREATE TABLE IF NOT EXISTS otp_codes (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      code TEXT NOT NULL,
      expiresAt TEXT NOT NULL,
      consumed INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_codes(phone);

    CREATE INDEX IF NOT EXISTS idx_consents_dp ON consents(dpId);
    CREATE INDEX IF NOT EXISTS idx_consents_status ON consents(status);
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entityType, entityId);
    CREATE INDEX IF NOT EXISTS idx_rights_status ON rights_requests(status);
    CREATE INDEX IF NOT EXISTS idx_grievances_status ON grievances(status);
  `);
}

/**
 * Lightweight additive migrations for databases created before a column existed.
 * CREATE TABLE IF NOT EXISTS never alters an existing table, so columns added to
 * the schema above must also be back-filled here. Each ALTER is guarded by a
 * column-existence check so this stays idempotent.
 */
export function runMigrations() {
  const addColumn = (table, column, ddl) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
    }
  };
  // research_docs: attached source document (uploaded legal file).
  addColumn("research_docs", "fileUrl", "fileUrl TEXT");
  addColumn("research_docs", "fileName", "fileName TEXT");
  addColumn("research_docs", "fileSize", "fileSize INTEGER");
  addColumn("research_docs", "fileType", "fileType TEXT");
}

// Create the schema at import time so modules that prepare statements at load
// (e.g. the audit hash-chain) always find their tables. Idempotent (IF NOT EXISTS).
initSchema();
runMigrations();
