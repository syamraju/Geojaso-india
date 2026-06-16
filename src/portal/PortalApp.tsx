import { Routes, Route, Navigate } from "react-router";
import { DpAuthProvider, useDpAuth } from "./DpAuthProvider";
import { PortalLogin } from "./PortalLogin";
import { PortalLayout } from "./PortalLayout";
import { PortalDashboard } from "./pages/PortalDashboard";
import { PortalConsents } from "./pages/PortalConsents";
import { PortalRequests } from "./pages/PortalRequests";
import { PortalGrievances } from "./pages/PortalGrievances";
import { PortalNominees } from "./pages/PortalNominees";
import { PortalProfile } from "./pages/PortalProfile";

function PortalRoutes() {
  const { authenticated } = useDpAuth();
  return (
    <Routes>
      <Route path="login" element={authenticated ? <Navigate to="/portal/dashboard" replace /> : <PortalLogin />} />
      {authenticated ? (
        <Route element={<PortalLayout />}>
          <Route index element={<Navigate to="/portal/dashboard" replace />} />
          <Route path="dashboard" element={<PortalDashboard />} />
          <Route path="consents" element={<PortalConsents />} />
          <Route path="requests" element={<PortalRequests />} />
          <Route path="grievances" element={<PortalGrievances />} />
          <Route path="nominees" element={<PortalNominees />} />
          <Route path="profile" element={<PortalProfile />} />
          <Route path="*" element={<Navigate to="/portal/dashboard" replace />} />
        </Route>
      ) : (
        <Route path="*" element={<Navigate to="/portal/login" replace />} />
      )}
    </Routes>
  );
}

/** Self-contained Data Principal portal mounted at /portal/* with its own auth. */
export function PortalApp() {
  return (
    <DpAuthProvider>
      <PortalRoutes />
    </DpAuthProvider>
  );
}
