import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page, noContent } from "../lib/response.js";
import { authenticate, requirePermission, hashPassword } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, pageParams, paginate, matches } from "../lib/util.js";

const router = Router();
router.use(authenticate);

function toUser(u) {
  return {
    id: u.id, username: u.username, email: u.email, firstName: u.firstName, lastName: u.lastName,
    role: u.role, status: u.status, lastLogin: u.lastLogin, createdAt: u.createdAt,
  };
}

router.get("/search", requirePermission("USERS:VIEW"), (req, res) => {
  const pp = pageParams(req.query);
  let rows = db.prepare(`SELECT * FROM users`).all();
  const { query, role, status } = req.query;
  if (query) rows = rows.filter((r) => matches(r.username, query) || matches(r.email, query) || matches(`${r.firstName} ${r.lastName}`, query));
  if (role) rows = rows.filter((r) => r.role === role);
  if (status) rows = rows.filter((r) => r.status === status);
  const { slice, total } = paginate(rows.map(toUser), { ...pp, sort: pp.sort ?? "createdAt" });
  return page(res, slice, total, pp.pageNum, pp.size);
});

router.get("/:id", requirePermission("USERS:VIEW"), (req, res) => {
  const u = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.params.id);
  if (!u) return fail(res, "User not found.", 404);
  return ok(res, toUser(u));
});

router.post("/", requirePermission("USERS:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.username || !b.email || !b.password || !b.role) return fail(res, "username, email, password and role are required.", 400);
  if (db.prepare(`SELECT 1 FROM users WHERE username = ? OR email = ?`).get(b.username, b.email)) return fail(res, "Username or email already exists.", 409);
  if (!db.prepare(`SELECT 1 FROM roles WHERE name = ?`).get(b.role)) return fail(res, `Role "${b.role}" does not exist.`, 400);
  const id = uuid();
  const t = now();
  db.prepare(`INSERT INTO users (id, username, email, firstName, lastName, passwordHash, role, status, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(id, b.username, b.email, b.firstName ?? "", b.lastName ?? "", hashPassword(b.password), b.role, "ACTIVE", t, t);
  audit({ action: "CREATE", entityType: "USER", entityId: id, module: "USERS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, toUser(db.prepare(`SELECT * FROM users WHERE id = ?`).get(id)), 201);
});

router.put("/:id", requirePermission("USERS:UPDATE"), (req, res) => {
  const u = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.params.id);
  if (!u) return fail(res, "User not found.", 404);
  const b = req.body ?? {};
  if (b.role && !db.prepare(`SELECT 1 FROM roles WHERE name = ?`).get(b.role)) return fail(res, `Role "${b.role}" does not exist.`, 400);
  db.prepare(`UPDATE users SET firstName=?, lastName=?, email=?, role=?, status=?, updatedAt=? WHERE id=?`).run(
    b.firstName ?? u.firstName, b.lastName ?? u.lastName, b.email ?? u.email, b.role ?? u.role, b.status ?? u.status, now(), req.params.id
  );
  audit({ action: "UPDATE", entityType: "USER", entityId: req.params.id, module: "USERS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, toUser(db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.params.id)));
});

router.put("/:id/reset-password", requirePermission("USERS:UPDATE"), (req, res) => {
  const u = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.params.id);
  if (!u) return fail(res, "User not found.", 404);
  const { newPassword } = req.body ?? {};
  if (!newPassword || newPassword.length < 8) return fail(res, "newPassword must be at least 8 characters.", 400);
  db.prepare(`UPDATE users SET passwordHash=?, status='ACTIVE', failedAttempts=0, updatedAt=? WHERE id=?`).run(hashPassword(newPassword), now(), req.params.id);
  audit({ action: "RESET_PASSWORD", entityType: "USER", entityId: req.params.id, module: "USERS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, { reset: true });
});

router.delete("/:id", requirePermission("USERS:DELETE"), (req, res) => {
  const u = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.params.id);
  if (!u) return fail(res, "User not found.", 404);
  if (u.username === "admin") return fail(res, "The primary admin account cannot be deleted.", 400);
  db.prepare(`DELETE FROM users WHERE id = ?`).run(req.params.id);
  audit({ action: "DELETE", entityType: "USER", entityId: req.params.id, module: "USERS", performedBy: req.user.username, ipAddress: req.ip });
  return noContent(res);
});

export default router;
