import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../db.js";
import { parseJson } from "./util.js";

const JWT_SECRET = process.env.DPCMS_JWT_SECRET ?? "dpcms-dev-secret-change-in-production";
const TOKEN_TTL = process.env.DPCMS_TOKEN_TTL ?? "8h";

export function hashPassword(plain) {
  return bcrypt.hashSync(plain, 10);
}

export function verifyPassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, username: user.username, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

/**
 * Resolve the set of permission codes a role grants. SUPER_ADMIN gets a wildcard.
 * Returns a Set of codes like "CONSENT:VIEW", or the single token "*".
 */
export function permissionsForRole(roleName) {
  const role = db.prepare(`SELECT * FROM roles WHERE name = ?`).get(roleName);
  if (!role) return new Set();
  if (role.name === "SUPER_ADMIN") return new Set(["*"]);
  const ids = parseJson(role.permissionIds, []);
  if (!ids.length) return new Set();
  const placeholders = ids.map(() => "?").join(",");
  const perms = db.prepare(`SELECT code FROM permissions WHERE id IN (${placeholders})`).all(...ids);
  return new Set(perms.map((p) => p.code));
}

/** Middleware: require a valid bearer token; attaches req.user. */
export function authenticate(req, res, next) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ success: false, data: null, error: "Authentication required.", timestamp: new Date().toISOString() });
  }
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ success: false, data: null, error: "Invalid or expired token.", timestamp: new Date().toISOString() });
  }
  const user = db.prepare(`SELECT id, username, email, role, status FROM users WHERE id = ?`).get(decoded.sub);
  if (!user || user.status !== "ACTIVE") {
    return res.status(401).json({ success: false, data: null, error: "User inactive or not found.", timestamp: new Date().toISOString() });
  }
  req.user = user;
  next();
}

/**
 * Middleware factory: enforce a permission code (server-side RBAC).
 * SUPER_ADMIN always passes. Otherwise the role must grant the exact code.
 */
export function requirePermission(code) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, data: null, error: "Authentication required.", timestamp: new Date().toISOString() });
    }
    const perms = permissionsForRole(req.user.role);
    if (perms.has("*") || perms.has(code)) return next();
    return res.status(403).json({ success: false, data: null, error: `Forbidden: missing permission ${code}.`, timestamp: new Date().toISOString() });
  };
}
