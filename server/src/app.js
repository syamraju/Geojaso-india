import express from "express";
import cors from "cors";
import { seedAll } from "./seed.js";

import authRoutes from "./routes/auth.routes.js";
import consentRoutes, { purposesRouter } from "./routes/consent.routes.js";
import noticeRoutes, { noticeTemplatesRouter, noticeConsentLogsRouter } from "./routes/notice.routes.js";
import cookieRoutes from "./routes/cookie.routes.js";
import breachRoutes from "./routes/breach.routes.js";
import rightsRoutes from "./routes/rights.routes.js";
import grievanceRoutes from "./routes/grievance.routes.js";
import auditRoutes from "./routes/audit.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import usersRoutes from "./routes/users.routes.js";
import rolesRoutes from "./routes/roles.routes.js";
import dpRoutes from "./routes/dp.routes.js";
import notificationRoutes from "./routes/notifications.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import publicRoutes from "./routes/public.routes.js";
import portalRoutes from "./routes/portal.routes.js";
import {
  ropaRouter, vendorRouter, pbdRouter, researchRouter, dataMapRouter,
  assessmentRouter, discoveryRouter, integrationRouter, permissionsRouter,
  UPLOAD_ROOT,
} from "./routes/modules.routes.js";

export function createApp() {
  seedAll();

  const app = express();
  app.set("trust proxy", true);
  app.use(cors());
  app.use(express.json({ limit: "5mb" }));

  app.get("/api/health", (req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

  // Uploaded legal documents (research repository attachments).
  app.use("/uploads", express.static(UPLOAD_ROOT));

  // Public (no auth)
  app.use("/api/public", publicRoutes);
  app.use("/api/auth", authRoutes);

  // Data Principal portal (OTP login + DP-scoped self-service)
  app.use("/api/portal", portalRoutes);

  // Authenticated module routes
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/consent", consentRoutes);
  app.use("/api/purposes", purposesRouter);
  app.use("/api/notices/templates", noticeTemplatesRouter);
  app.use("/api/notices/consent-logs", noticeConsentLogsRouter);
  app.use("/api/notices", noticeRoutes);
  app.use("/api/cookies", cookieRoutes);
  app.use("/api/breaches", breachRoutes);
  app.use("/api/rights", rightsRoutes);
  app.use("/api/grievances", grievanceRoutes);
  app.use("/api/audit", auditRoutes);
  app.use("/api/settings", settingsRoutes);
  app.use("/api/users", usersRoutes);
  app.use("/api/roles", rolesRoutes);
  app.use("/api/permissions", permissionsRouter);
  app.use("/api/dp", dpRoutes);
  app.use("/api/notifications", notificationRoutes);

  // New DPDP modules
  app.use("/api/ropa", ropaRouter);
  app.use("/api/vendors", vendorRouter);
  app.use("/api/pbd", pbdRouter);
  app.use("/api/research", researchRouter);
  app.use("/api/data-map", dataMapRouter);
  app.use("/api/assessments", assessmentRouter);
  app.use("/api/discovery", discoveryRouter);
  app.use("/api/integrations", integrationRouter);

  // 404 for unknown API routes
  app.use("/api", (req, res) => {
    res.status(404).json({ success: false, data: null, error: `No route: ${req.method} ${req.originalUrl}`, timestamp: new Date().toISOString() });
  });

  // Error handler
  app.use((err, req, res, next) => {
    console.error("[error]", err);
    res.status(500).json({ success: false, data: null, error: err.message ?? "Internal server error", timestamp: new Date().toISOString() });
  });

  return app;
}
