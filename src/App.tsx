import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { setTokenProvider } from "./api/client";
import { MainLayout } from "./layouts/MainLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { ConsentDashboardPage } from "./pages/consent/ConsentDashboardPage";
import { ConsentListPage } from "./pages/consent/ConsentListPage";
import { ConsentDetailPage } from "./pages/consent/ConsentDetailPage";
import { PurposeListPage } from "./pages/consent/PurposeListPage";
import { ConsentCollectionPage } from "./pages/consent/ConsentCollectionPage";
import { TemplateListPage } from "./pages/notification/TemplateListPage";
import { NoticeListPage } from "./pages/notice/NoticeListPage";
import { NoticeFormPage } from "./pages/notice/NoticeFormPage";
import { NoticeTemplateListPage } from "./pages/notice/NoticeTemplateListPage";
import { RightsListPage } from "./pages/rights/RightsListPage";
import { RightsDetailPage } from "./pages/rights/RightsDetailPage";
import { GrievanceListPage } from "./pages/grievance/GrievanceListPage";
import { GrievanceDetailPage } from "./pages/grievance/GrievanceDetailPage";
import { BreachDashboardPage } from "./pages/breach/BreachDashboardPage";
import { BreachListPage } from "./pages/breach/BreachListPage";
import { BreachDetailPage } from "./pages/breach/BreachDetailPage";
import { BreachReportFormPage } from "./pages/breach/BreachReportFormPage";
import { AuditLogPage } from "./pages/audit/AuditLogPage";
import { SettingsPage } from "./pages/settings/SettingsPage";
import { ConsentPublicPage } from "./pages/public/ConsentPublicPage";
import { CookieBannerListPage } from "./pages/cookie/CookieBannerListPage";
import { CookieBannerFormPage } from "./pages/cookie/CookieBannerFormPage";
import { CookieConsentLogPage } from "./pages/cookie/CookieConsentLogPage";
import { NoticeConsentLogPage } from "./pages/notice/NoticeConsentLogPage";
import { RopaPage } from "./pages/governance/RopaPage";
import { AssessmentsPage } from "./pages/governance/AssessmentsPage";
import { VendorsPage } from "./pages/governance/VendorsPage";
import { PbdPage } from "./pages/governance/PbdPage";
import { ResearchPage } from "./pages/governance/ResearchPage";
import { DataMapPage } from "./pages/governance/DataMapPage";
import { DiscoveryPage } from "./pages/governance/DiscoveryPage";
import { IntegrationsPage } from "./pages/governance/IntegrationsPage";
import { PortalApp } from "./portal/PortalApp";

/** Syncs the auth token from AuthContext into the API client */
function TokenSync() {
  const { token } = useAuth();
  useEffect(() => {
    setTokenProvider(() => token);
  }, [token]);
  return null;
}

function PlaceholderPage({ title }: { readonly title: string }) {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold text-foreground">{title}</h1>
      <div className="rounded-lg border bg-white p-8 text-center text-foreground/50 shadow-sm">
        <p>This page is under construction.</p>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <TokenSync />
        <Routes>
          {/* Public route — no admin auth required */}
          <Route path="/consent/grant" element={<ConsentPublicPage />} />

          {/* Data Principal self-service portal — own OTP auth, separate from admin */}
          <Route path="/portal/*" element={<PortalApp />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />

            {/* Consent Management */}
            <Route path="consent" element={<ConsentDashboardPage />} />
            <Route path="consent/list" element={<ConsentListPage />} />
            <Route path="consent/:id" element={<ConsentDetailPage />} />
            <Route path="consent/purposes" element={<PurposeListPage />} />
            <Route path="consent/collect" element={<ConsentCollectionPage />} />

            {/* Privacy Notices */}
            <Route path="notices" element={<NoticeListPage />} />
            <Route path="notices/new" element={<NoticeFormPage />} />
            <Route path="notices/:id/edit" element={<NoticeFormPage />} />

            {/* Notice Consent Logs */}
            <Route path="notices/consent-logs" element={<NoticeConsentLogPage />} />

            {/* Notice Templates */}
            <Route path="notices/templates" element={<NoticeTemplateListPage />} />
            <Route path="notices/templates/new" element={<NoticeFormPage />} />
            <Route path="notices/templates/:id/edit" element={<NoticeFormPage />} />

            {/* Notification Templates */}
            <Route path="notifications/templates" element={<TemplateListPage />} />

            {/* Data Principal Rights */}
            <Route path="rights" element={<RightsListPage />} />
            <Route path="rights/:id" element={<RightsDetailPage />} />

            {/* Grievance Management */}
            <Route path="grievances" element={<GrievanceListPage />} />
            <Route path="grievances/:id" element={<GrievanceDetailPage />} />

            {/* Breach Management */}
            <Route path="breach" element={<BreachDashboardPage />} />
            <Route path="breach/list" element={<BreachListPage />} />
            <Route path="breach/:id" element={<BreachDetailPage />} />
            <Route path="breach/:id/reports/new" element={<BreachReportFormPage />} />

            {/* Cookie Consent */}
            <Route path="cookies" element={<CookieBannerListPage />} />
            <Route path="cookies/new" element={<CookieBannerFormPage />} />
            <Route path="cookies/:id/edit" element={<CookieBannerFormPage />} />
            <Route path="cookies/logs" element={<CookieConsentLogPage />} />

            {/* Audit & Settings */}
            <Route path="audit" element={<AuditLogPage />} />
            <Route path="settings" element={<SettingsPage />} />

            {/* Governance & DPDP modules */}
            <Route path="ropa" element={<RopaPage />} />
            <Route path="assessments" element={<AssessmentsPage />} />
            <Route path="vendors" element={<VendorsPage />} />
            <Route path="pbd" element={<PbdPage />} />
            <Route path="research" element={<ResearchPage />} />
            <Route path="data-map" element={<DataMapPage />} />
            <Route path="discovery" element={<DiscoveryPage />} />
            <Route path="integrations" element={<IntegrationsPage />} />
            <Route
              path="governance"
              element={<PlaceholderPage title="Data Governance" />}
            />

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
