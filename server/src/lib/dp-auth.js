import crypto from "crypto";
import jwt from "jsonwebtoken";
import { db } from "../db.js";
import { uuid, now } from "./util.js";

const JWT_SECRET = process.env.DPCMS_JWT_SECRET ?? "dpcms-dev-secret-change-in-production";
const DP_TOKEN_TTL = process.env.DPCMS_DP_TOKEN_TTL ?? "2h";
const OTP_TTL_MS = 5 * 60 * 1000;
const IS_PROD = process.env.NODE_ENV === "production";
/** Master OTP for demo/dev so the portal is testable without an SMS gateway. */
const MASTER_OTP = "123456";

/** Generate + persist a 6-digit OTP for a phone. Returns the code (dev only). */
export function issueOtp(phone) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  // Invalidate older unconsumed codes for this phone.
  db.prepare(`UPDATE otp_codes SET consumed = 1 WHERE phone = ? AND consumed = 0`).run(phone);
  db.prepare(`INSERT INTO otp_codes (id, phone, code, expiresAt, consumed, createdAt) VALUES (?,?,?,?,?,?)`)
    .run(uuid(), phone, code, expiresAt, 0, now());
  return code;
}

/** Verify an OTP. Accepts the stored code, or the master demo code in non-prod. */
export function verifyOtp(phone, code) {
  if (!IS_PROD && code === MASTER_OTP) return true;
  const row = db.prepare(`SELECT * FROM otp_codes WHERE phone = ? AND code = ? AND consumed = 0 ORDER BY createdAt DESC LIMIT 1`).get(phone, code);
  if (!row) return false;
  if (row.expiresAt < now()) return false;
  db.prepare(`UPDATE otp_codes SET consumed = 1 WHERE id = ?`).run(row.id);
  return true;
}

export const MASTER_OTP_HINT = IS_PROD ? null : MASTER_OTP;

export function signDpToken(dp) {
  return jwt.sign(
    { sub: dp.id, ucic: dp.ucicId, name: dp.name, scope: "DP" },
    JWT_SECRET,
    { expiresIn: DP_TOKEN_TTL }
  );
}

/**
 * Middleware: require a valid Data-Principal token (scope "DP").
 * Admin tokens are rejected (no scope/different sub) and vice-versa, giving a
 * hard wall between the admin portal and the data-principal portal.
 */
export function authenticateDp(req, res, next) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  const unauthorized = (msg) => res.status(401).json({ success: false, data: null, error: msg, timestamp: now() });
  if (!token) return unauthorized("Authentication required.");
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return unauthorized("Invalid or expired session.");
  }
  if (decoded.scope !== "DP") return unauthorized("Not a data-principal session.");
  const dp = db.prepare(`SELECT * FROM data_principals WHERE id = ?`).get(decoded.sub);
  if (!dp || !dp.active) return unauthorized("Account not found or inactive.");
  req.dp = { id: dp.id, ucicId: dp.ucicId, name: dp.name };
  next();
}
