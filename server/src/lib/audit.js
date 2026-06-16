import crypto from "crypto";
import { db } from "../db.js";
import { uuid, now } from "./util.js";

/**
 * Append an immutable, hash-chained audit entry.
 *
 * Each row's hash = sha256(prevHash + canonical-fields). Because every hash
 * folds in the previous row's hash, editing or deleting any historical row
 * invalidates every subsequent hash — making tampering detectable. This is the
 * tamper-evident audit log required by DPDP Rules / RFP §14.
 */
const insertStmt = db.prepare(`
  INSERT INTO audit_log (id, action, entityType, entityId, module, performedBy, ipAddress, details, prevHash, hash, performedAt)
  VALUES (@id, @action, @entityType, @entityId, @module, @performedBy, @ipAddress, @details, @prevHash, @hash, @performedAt)
`);

const lastHashStmt = db.prepare(`SELECT hash FROM audit_log ORDER BY seq DESC LIMIT 1`);

export function audit({ action, entityType, entityId = "", module = "", performedBy = "system", ipAddress = "", details = null }) {
  const id = uuid();
  const performedAt = now();
  const prevRow = lastHashStmt.get();
  const prevHash = prevRow?.hash ?? "GENESIS";
  const detailsStr = details == null ? null : (typeof details === "string" ? details : JSON.stringify(details));

  const payload = [prevHash, id, action, entityType, entityId, module, performedBy, ipAddress, detailsStr ?? "", performedAt].join("|");
  const hash = crypto.createHash("sha256").update(payload).digest("hex");

  insertStmt.run({ id, action, entityType, entityId, module, performedBy, ipAddress, details: detailsStr, prevHash, hash, performedAt });
  return { id, hash, performedAt };
}

/** Recompute the chain and report the first row (if any) where it breaks. */
export function verifyChain() {
  const rows = db.prepare(`SELECT * FROM audit_log ORDER BY seq ASC`).all();
  let prevHash = "GENESIS";
  for (const row of rows) {
    const payload = [prevHash, row.id, row.action, row.entityType, row.entityId, row.module, row.performedBy, row.ipAddress, row.details ?? "", row.performedAt].join("|");
    const expected = crypto.createHash("sha256").update(payload).digest("hex");
    if (expected !== row.hash || row.prevHash !== prevHash) {
      return { valid: false, brokenAt: row.id, brokenSeq: row.seq, totalEntries: rows.length };
    }
    prevHash = row.hash;
  }
  return { valid: true, brokenAt: null, totalEntries: rows.length };
}

/** Express middleware: records a write action after a successful (2xx) response. */
export function auditMiddleware(action, entityType, module, getEntityId) {
  return (req, res, next) => {
    res.on("finish", () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        audit({
          action,
          entityType,
          entityId: getEntityId ? getEntityId(req, res) : (req.params.id ?? ""),
          module,
          performedBy: req.user?.username ?? "anonymous",
          ipAddress: req.ip ?? "",
        });
      }
    });
    next();
  };
}
