import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from "react";

interface AuthContextType {
  readonly authenticated: boolean;
  readonly username: string;
  readonly email: string;
  readonly roles: readonly string[];
  readonly permissions: readonly string[];
  readonly token: string | undefined;
  readonly logout: () => void;
  readonly login: (email: string, password: string) => Promise<void>;
  readonly loginLoading: boolean;
  readonly loginError: string | null;
  readonly hasPermission: (code: string) => boolean;
}

const AuthContext = createContext<AuthContextType>({
  authenticated: false,
  username: "",
  email: "",
  roles: [],
  permissions: [],
  token: undefined,
  logout: () => {},
  login: async () => {},
  loginLoading: false,
  loginError: null,
  hasPermission: () => false,
});

export function useAuth(): AuthContextType {
  return useContext(AuthContext);
}

interface AuthProviderProps {
  readonly children: ReactNode;
}

const STORAGE_KEY = "dpcms_session_v2";
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

interface SessionUser {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: string;
}

interface StoredSession {
  readonly token: string;
  readonly user: SessionUser;
  readonly permissions: readonly string[];
}

function getStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StoredSession;
  } catch {
    /* ignore */
  }
  return null;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<StoredSession | null>(() => getStoredSession());
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const logout = useCallback(() => {
    const token = getStoredSession()?.token;
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
    // Best-effort server-side audit of logout; ignore failures.
    if (token) {
      fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  }, []);

  const handleLogin = useCallback(async (email: string, password: string) => {
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        setLoginError(json.error ?? "Invalid email or password. Please try again.");
        return;
      }
      const next: StoredSession = {
        token: json.data.token,
        user: json.data.user,
        permissions: json.data.permissions ?? [],
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSession(next);
    } catch {
      setLoginError("Cannot reach the server. Please ensure the backend is running.");
    } finally {
      setLoginLoading(false);
    }
  }, []);

  const hasPermission = useCallback(
    (code: string): boolean => {
      if (!session) return false;
      return session.permissions.includes("*") || session.permissions.includes(code);
    },
    [session],
  );

  const value: AuthContextType = session
    ? {
        authenticated: true,
        username: session.user.username,
        email: session.user.email,
        roles: [session.user.role.toLowerCase(), "dpcms-admin"],
        permissions: session.permissions,
        token: session.token,
        logout,
        login: handleLogin,
        loginLoading,
        loginError,
        hasPermission,
      }
    : {
        authenticated: false,
        username: "",
        email: "",
        roles: [],
        permissions: [],
        token: undefined,
        logout,
        login: handleLogin,
        loginLoading,
        loginError,
        hasPermission,
      };

  // Always render children so public routes (e.g. /consent/grant) work
  // without authentication. ProtectedRoute handles admin auth gating.
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
