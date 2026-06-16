import { Router } from "express";
import { db } from "../db.js";
import { ok } from "../lib/response.js";
import { authenticate } from "../lib/auth.js";
import { now } from "../lib/util.js";

const router = Router();
router.use(authenticate);

/** Aggregated home-dashboard KPIs across all modules. */
router.get("/", (req, res) => {
  const count = (sql, ...args) => db.prepare(sql).get(...args).c;
  const t = now();
  return ok(res, {
    activeConsents: count(`SELECT COUNT(*) c FROM consents WHERE status='ACTIVE'`),
    totalConsents: count(`SELECT COUNT(*) c FROM consents`),
    withdrawnConsents: count(`SELECT COUNT(*) c FROM consents WHERE status IN ('WITHDRAWN','REVOKED')`),
    rightsRequests: count(`SELECT COUNT(*) c FROM rights_requests WHERE status NOT IN ('COMPLETED','REJECTED')`),
    rightsOverdue: count(`SELECT COUNT(*) c FROM rights_requests WHERE slaDeadline < ? AND status NOT IN ('COMPLETED','REJECTED')`, t),
    openGrievances: count(`SELECT COUNT(*) c FROM grievances WHERE status NOT IN ('RESOLVED','CLOSED')`),
    grievancesOverdue: count(`SELECT COUNT(*) c FROM grievances WHERE slaDeadline < ? AND status NOT IN ('RESOLVED','CLOSED')`, t),
    breachIncidents: count(`SELECT COUNT(*) c FROM breaches WHERE status NOT IN ('CLOSED')`),
    publishedNotices: count(`SELECT COUNT(*) c FROM notices WHERE status='PUBLISHED' AND isTemplate=0`),
    ropaRecords: count(`SELECT COUNT(*) c FROM ropa`),
    openAssessments: count(`SELECT COUNT(*) c FROM assessments WHERE status NOT IN ('COMPLETED','APPROVED')`),
    highRiskVendors: count(`SELECT COUNT(*) c FROM vendors WHERE riskLevel IN ('HIGH','CRITICAL')`),
    cookieBanners: count(`SELECT COUNT(*) c FROM cookie_banners WHERE active=1`),
  });
});

export default router;
