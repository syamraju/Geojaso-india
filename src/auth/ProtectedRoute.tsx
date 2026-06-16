import { useAuth } from "./AuthProvider";
import { FullScreenLogin } from "@/components/ui/full-screen-login";
import type { ReactNode } from "react";

interface ProtectedRouteProps {
  readonly children: ReactNode;
  readonly requiredRoles?: readonly string[];
}

export function ProtectedRoute({
  children,
  requiredRoles = [],
}: ProtectedRouteProps) {
  const { authenticated, roles, login, loginLoading, loginError } = useAuth();

  if (!authenticated) {
    return (
      <FullScreenLogin
        onLogin={login}
        loading={loginLoading}
        error={loginError}
      />
    );
  }

  if (requiredRoles.length > 0) {
    const hasRequiredRole = requiredRoles.some((role) => roles.includes(role));
    if (!hasRequiredRole) {
      return (
        <div className="flex h-screen items-center justify-center">
          <div className="text-center">
            <h1 className="mb-2 text-2xl font-bold text-red-600">
              Access Denied
            </h1>
            <p className="text-foreground/50">
              You do not have the required permissions to access this page.
            </p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}
