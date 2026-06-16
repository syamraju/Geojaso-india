import { NavLink, Outlet, useNavigate } from "react-router";
import { LayoutDashboard, FileCheck2, UserCog, MessageSquareWarning, Users2, UserCircle, LogOut, ShieldCheck } from "lucide-react";
import { useDpAuth } from "./DpAuthProvider";

const COLOR = "#006B3F";

const NAV = [
  { to: "/portal/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/portal/consents", label: "My Consents", icon: FileCheck2 },
  { to: "/portal/requests", label: "My Requests", icon: UserCog },
  { to: "/portal/grievances", label: "Grievances", icon: MessageSquareWarning },
  { to: "/portal/nominees", label: "Nominees", icon: Users2 },
  { to: "/portal/profile", label: "Profile", icon: UserCircle },
];

export function PortalLayout() {
  const { dp, logout } = useDpAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#f6f8f7" }}>
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: `${COLOR}15` }}>
              <ShieldCheck style={{ width: 20, height: 20, color: COLOR }} />
            </div>
            <div>
              <div className="text-[14px] font-bold leading-4 text-zinc-900">KSCB Privacy Portal</div>
              <div className="text-[11px] text-zinc-400">Data Principal Self-Service</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[13px] font-medium text-zinc-800">{dp?.name}</div>
              <div className="text-[11px] text-zinc-400">+91 {dp?.ucicId}</div>
            </div>
            <button
              type="button"
              onClick={() => { logout(); navigate("/portal/login"); }}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-[12px] font-medium text-zinc-600 hover:bg-zinc-50"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
        {/* Nav tabs */}
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors ${
                  isActive ? "text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
                }`
              }
              style={({ isActive }) => (isActive ? { borderColor: COLOR, color: COLOR } : undefined)}
            >
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}

export { COLOR as PORTAL_COLOR };
