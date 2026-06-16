import { Router } from "express";
import { db } from "../db.js";
import { ok, fail } from "../lib/response.js";
import { verifyPassword, signToken, permissionsForRole, authenticate, hashPassword } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { now } from "../lib/util.js";

const router = Router();

/** POST /api/auth/login — email + password → JWT + profile + permissions. */
router.post("/login", (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) return fail(res, "Email and password are required.", 400);

  const user = db.prepare(`SELECT * FROM users WHERE email = ? OR username = ?`).get(email, email);
  if (!user) {
    audit({ action: "LOGIN_FAILED", entityType: "AUTH", module: "AUTH", performedBy: email, ipAddress: req.ip, details: "unknown user" });
    return fail(res, "Invalid email or password.", 401);
  }
  if (user.status !== "ACTIVE") {
    return fail(res, "Account is locked or inactive. Contact your administrator.", 403);
  }
  if (!verifyPassword(password, user.passwordHash)) {
    db.prepare(`UPDATE users SET failedAttempts = failedAttempts + 1 WHERE id = ?`).run(user.id);
    const sec = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key='security'`).get()?.value ?? "{}");
    const updated = db.prepare(`SELECT failedAttempts FROM users WHERE id = ?`).get(user.id);
    if (sec.maxLoginAttempts && updated.failedAttempts >= sec.maxLoginAttempts) {
      db.prepare(`UPDATE users SET status='LOCKED' WHERE id = ?`).run(user.id);
    }
    audit({ action: "LOGIN_FAILED", entityType: "AUTH", entityId: user.id, module: "AUTH", performedBy: user.username, ipAddress: req.ip });
    return fail(res, "Invalid email or password.", 401);
  }

  db.prepare(`UPDATE users SET failedAttempts = 0, lastLogin = ? WHERE id = ?`).run(now(), user.id);
  const token = signToken(user);
  const perms = [...permissionsForRole(user.role)];
  audit({ action: "LOGIN", entityType: "AUTH", entityId: user.id, module: "AUTH", performedBy: user.username, ipAddress: req.ip });

  return ok(res, {
    token,
    user: {
      id: user.id, username: user.username, email: user.email,
      firstName: user.firstName, lastName: user.lastName, role: user.role,
    },
    permissions: perms,
  });
});

/** GET /api/auth/me — current user from token. */
router.get("/me", authenticate, (req, res) => {
  const user = db.prepare(`SELECT id, username, email, firstName, lastName, role FROM users WHERE id = ?`).get(req.user.id);
  const perms = [...permissionsForRole(req.user.role)];
  return ok(res, { user, permissions: perms });
});

/** POST /api/auth/logout — stateless; recorded for audit. */
router.post("/logout", authenticate, (req, res) => {
  audit({ action: "LOGOUT", entityType: "AUTH", entityId: req.user.id, module: "AUTH", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, { loggedOut: true });
});

/** POST /api/auth/change-password — self-service password change. */
router.post("/change-password", authenticate, (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (!currentPassword || !newPassword) return fail(res, "Current and new password are required.", 400);
  if (newPassword.length < 8) return fail(res, "New password must be at least 8 characters.", 400);
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user.id);
  if (!verifyPassword(currentPassword, user.passwordHash)) return fail(res, "Current password is incorrect.", 400);
  db.prepare(`UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?`).run(hashPassword(newPassword), now(), user.id);
  audit({ action: "CHANGE_PASSWORD", entityType: "USER", entityId: user.id, module: "USERS", performedBy: user.username, ipAddress: req.ip });
  return ok(res, { changed: true });
});

export default router;
