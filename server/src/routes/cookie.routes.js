import { Router } from "express";
import crypto from "crypto";
import { db } from "../db.js";
import { ok, fail, page, noContent } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, parseJson } from "../lib/util.js";

const router = Router();
router.use(authenticate);

function hydrate(b) {
  if (!b) return b;
  return { ...b, active: !!b.active, categories: parseJson(b.categories, []), style: parseJson(b.style, {}) };
}

router.get("/banners", requirePermission("COOKIE:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM cookie_banners`).all().map(hydrate));
});

router.get("/banners/:id", requirePermission("COOKIE:VIEW"), (req, res) => {
  const b = db.prepare(`SELECT * FROM cookie_banners WHERE id = ?`).get(req.params.id);
  if (!b) return fail(res, "Banner not found.", 404);
  return ok(res, hydrate(b));
});

router.post("/banners", requirePermission("COOKIE:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.name || !b.domain) return fail(res, "name and domain are required.", 400);
  const id = uuid();
  const t = now();
  db.prepare(`INSERT INTO cookie_banners (id, name, domain, heading, description, policyUrl, categories, style, active, createdAt, updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, b.name, b.domain, b.heading ?? "", b.description ?? "", b.policyUrl ?? "",
    JSON.stringify(b.categories ?? []), JSON.stringify(b.style ?? {}), 1, t, t
  );
  audit({ action: "CREATE", entityType: "COOKIE_BANNER", entityId: id, module: "COOKIE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM cookie_banners WHERE id = ?`).get(id)), 201);
});

router.put("/banners/:id", requirePermission("COOKIE:UPDATE"), (req, res) => {
  const ex = db.prepare(`SELECT * FROM cookie_banners WHERE id = ?`).get(req.params.id);
  if (!ex) return fail(res, "Banner not found.", 404);
  const b = req.body ?? {};
  db.prepare(`UPDATE cookie_banners SET name=?, domain=?, heading=?, description=?, policyUrl=?, categories=?, style=?, active=?, updatedAt=? WHERE id=?`).run(
    b.name ?? ex.name, b.domain ?? ex.domain, b.heading ?? ex.heading, b.description ?? ex.description, b.policyUrl ?? ex.policyUrl,
    JSON.stringify(b.categories ?? parseJson(ex.categories, [])), JSON.stringify(b.style ?? parseJson(ex.style, {})),
    b.active === undefined ? ex.active : (b.active ? 1 : 0), now(), req.params.id
  );
  audit({ action: "UPDATE", entityType: "COOKIE_BANNER", entityId: req.params.id, module: "COOKIE", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, hydrate(db.prepare(`SELECT * FROM cookie_banners WHERE id = ?`).get(req.params.id)));
});

router.post("/banners/:id/toggle", requirePermission("COOKIE:UPDATE"), (req, res) => {
  const ex = db.prepare(`SELECT * FROM cookie_banners WHERE id = ?`).get(req.params.id);
  if (!ex) return fail(res, "Banner not found.", 404);
  db.prepare(`UPDATE cookie_banners SET active=?, updatedAt=? WHERE id=?`).run(ex.active ? 0 : 1, now(), req.params.id);
  return ok(res, hydrate(db.prepare(`SELECT * FROM cookie_banners WHERE id = ?`).get(req.params.id)));
});

router.delete("/banners/:id", requirePermission("COOKIE:DELETE"), (req, res) => {
  if (!db.prepare(`SELECT 1 FROM cookie_banners WHERE id = ?`).get(req.params.id)) return fail(res, "Banner not found.", 404);
  db.prepare(`DELETE FROM cookie_banners WHERE id = ?`).run(req.params.id);
  audit({ action: "DELETE", entityType: "COOKIE_BANNER", entityId: req.params.id, module: "COOKIE", performedBy: req.user.username, ipAddress: req.ip });
  return noContent(res);
});

/* Consent logs */
router.get("/logs", requirePermission("COOKIE:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM cookie_consent_logs`).all();
  if (req.query.bannerId) rows = rows.filter((r) => r.bannerId === req.query.bannerId);
  rows = rows.map((r) => ({ ...r, consentGiven: !!r.consentGiven, acceptedCategories: parseJson(r.acceptedCategories, []), rejectedCategories: parseJson(r.rejectedCategories, []) }));
  const { slice, total } = paginate(rows, { ...pp, sort: pp.sort ?? "consentedAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

router.post("/logs", (req, res) => {
  // Public-ish: record a visitor's cookie choice (no admin permission needed).
  const b = req.body ?? {};
  if (!b.bannerId) return fail(res, "bannerId is required.", 400);
  const banner = db.prepare(`SELECT * FROM cookie_banners WHERE id = ?`).get(b.bannerId);
  const id = uuid();
  const ipHash = "sha256:" + crypto.createHash("sha256").update(req.ip ?? "0.0.0.0").digest("hex").slice(0, 16);
  db.prepare(`INSERT INTO cookie_consent_logs (id, bannerId, bannerName, domain, visitorId, ipHash, userAgent, consentGiven, acceptedCategories, rejectedCategories, consentedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, b.bannerId, banner?.name ?? "", banner?.domain ?? "", b.visitorId ?? uuid(), ipHash, b.userAgent ?? "",
    b.consentGiven ? 1 : 0, JSON.stringify([...new Set(["essential", ...(b.acceptedCategories ?? [])])]),
    JSON.stringify(b.rejectedCategories ?? []), now()
  );
  return ok(res, db.prepare(`SELECT * FROM cookie_consent_logs WHERE id = ?`).get(id), 201);
});

/**
 * Simulated cookie auto-scan & categorization (RFP §2.A). Produces a realistic
 * set of cookies classified into essential/analytics/marketing/functional with
 * provider + duration, as a real scanner would after crawling the domain.
 */
router.post("/scan", requirePermission("COOKIE:CREATE"), (req, res) => {
  const domain = req.body?.domain;
  if (!domain) return fail(res, "domain is required.", 400);
  const catalog = [
    { name: "JSESSIONID", category: "essential", provider: domain, purpose: "Session management", durationDays: 0, isThirdParty: 0 },
    { name: "csrf_token", category: "essential", provider: domain, purpose: "CSRF protection", durationDays: 0, isThirdParty: 0 },
    { name: "_ga", category: "analytics", provider: "Google Analytics", purpose: "Visitor analytics", durationDays: 730, isThirdParty: 1 },
    { name: "_gid", category: "analytics", provider: "Google Analytics", purpose: "Visitor analytics", durationDays: 1, isThirdParty: 1 },
    { name: "_fbp", category: "marketing", provider: "Meta", purpose: "Ad targeting", durationDays: 90, isThirdParty: 1 },
    { name: "IDE", category: "marketing", provider: "DoubleClick", purpose: "Ad targeting", durationDays: 390, isThirdParty: 1 },
    { name: "lang_pref", category: "functional", provider: domain, purpose: "Language preference", durationDays: 365, isThirdParty: 0 },
  ];
  db.prepare(`DELETE FROM scanned_cookies WHERE domain = ?`).run(domain);
  const t = now();
  const insert = db.prepare(`INSERT INTO scanned_cookies (id, domain, name, category, provider, purpose, durationDays, isThirdParty, scannedAt) VALUES (?,?,?,?,?,?,?,?,?)`);
  const tx = db.transaction(() => {
    for (const c of catalog) insert.run(uuid(), domain, c.name, c.category, c.provider, c.purpose, c.durationDays, c.isThirdParty, t);
  });
  tx();
  audit({ action: "SCAN", entityType: "COOKIE", entityId: domain, module: "COOKIE", performedBy: req.user.username, ipAddress: req.ip, details: `${catalog.length} cookies found` });
  const summary = catalog.reduce((acc, c) => ({ ...acc, [c.category]: (acc[c.category] ?? 0) + 1 }), {});
  return ok(res, { domain, total: catalog.length, summary, cookies: catalog });
});

router.get("/scan/:domain", requirePermission("COOKIE:VIEW"), (req, res) => {
  const rows = db.prepare(`SELECT * FROM scanned_cookies WHERE domain = ?`).all(req.params.domain).map((c) => ({ ...c, isThirdParty: !!c.isThirdParty }));
  return ok(res, rows);
});

export default router;
