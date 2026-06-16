import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { portalApi, DP_SESSION_KEY, type DpSession, type PortalProfile } from "@/api/portal-api";

interface DpAuthContextType {
  readonly authenticated: boolean;
  readonly dp: PortalProfile | null;
  readonly logout: () => void;
  readonly setSession: (session: DpSession) => void;
}

const DpAuthContext = createContext<DpAuthContextType>({
  authenticated: false,
  dp: null,
  logout: () => {},
  setSession: () => {},
});

export function useDpAuth(): DpAuthContextType {
  return useContext(DpAuthContext);
}

function loadSession(): DpSession | null {
  try {
    const raw = localStorage.getItem(DP_SESSION_KEY);
    if (raw) return JSON.parse(raw) as DpSession;
  } catch {
    /* ignore */
  }
  return null;
}

export function DpAuthProvider({ children }: { readonly children: ReactNode }) {
  const [session, setSessionState] = useState<DpSession | null>(() => loadSession());

  const setSession = useCallback((next: DpSession) => {
    localStorage.setItem(DP_SESSION_KEY, JSON.stringify(next));
    setSessionState(next);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(DP_SESSION_KEY);
    setSessionState(null);
  }, []);

  const value: DpAuthContextType = {
    authenticated: !!session,
    dp: session?.dp ?? null,
    logout,
    setSession,
  };

  return <DpAuthContext.Provider value={value}>{children}</DpAuthContext.Provider>;
}

/** Re-export for convenience. */
export { portalApi };
