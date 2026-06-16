import { Router } from "express";
import { db } from "../db.js";
import { ok, fail } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { parseJson } from "../lib/util.js";

const router = Router();
router.use(authenticate);

function getSetting(key) {
  const row = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(key);
  return row ? parseJson(row.value, {}) : {};
}
function putSetting(key, patch, req) {
  const current = getSetting(key);
  const merged = { ...current, ...patch };
  db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(key, JSON.stringify(merged));
  audit({ action: "UPDATE", entityType: "SETTINGS", entityId: key, module: "SETTINGS", performedBy: req.user.username, ipAddress: req.ip });
  return merged;
}

for (const key of ["organization", "security", "notifications"]) {
  router.get(`/${key}`, requirePermission("SETTINGS:VIEW"), (req, res) => ok(res, getSetting(key)));
  router.put(`/${key}`, requirePermission("SETTINGS:UPDATE"), (req, res) => ok(res, putSetting(key, req.body ?? {}, req)));
}

export default router;
