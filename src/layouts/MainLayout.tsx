import { useState, useCallback, useMemo } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ScrollText,
  Users,
  MessageSquareWarning,
  ShieldAlert,
  Cookie,
  ClipboardList,
  Settings,
  ChevronDown,
  Search,
  LogOut,
  BarChart3,
  List,
  FolderTree,
  Send,
  FilePlus,
  Bell,
  User,
  Plus,
  Gauge,
  FileText,
  ShieldCheck,
  Boxes,
  Network,
  ScanSearch,
  Map as MapIcon,
  Library,
} from "lucide-react";

/* ======================== Brand Logo (1K) ================================ */

function BrandLogoSvg({ size = 28 }: { size?: number }) {
  const id = "bl" + Math.random().toString(36).slice(2, 6);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`${id}-g`} x1="0.2" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
      </defs>
      <rect x="18" y="8" width="22" height="8" rx="2" fill={`url(#${id}-g)`} />
      <rect x="28" y="8" width="12" height="46" rx="2" fill={`url(#${id}-g)`} />
      {[
        [20, 56], [28, 56], [36, 56], [44, 56],
        [20, 64], [28, 64], [36, 64], [44, 64],
        [20, 72], [28, 72], [36, 72], [44, 72],
        [24, 80], [32, 80], [40, 80],
        [28, 88], [36, 88],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="3.2" fill={i < 8 ? `url(#${id}-g)` : "#B91C1C"} opacity={i < 4 ? 0.9 : 0.75} />
      ))}
      <path d="M52 18 H62 V42 L80 18 H92 L72 46 L93 78 Q95 82 91 86 L82 92 Q76 96 72 90 L62 68 V78 Q62 90 72 92 H52 V18Z" fill="#7F1D1D" />
      <path d="M62 78 Q62 90 74 92 Q82 94 86 88 L93 78" fill="#7F1D1D" />
    </svg>
  );
}

/* ======================== Navigation data ================================ */

interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly path?: string;
  readonly children?: readonly NavItem[];
}

interface NavGroup {
  readonly label?: string;
  readonly items: readonly NavItem[];
}

const NAV_GROUPS: readonly NavGroup[] = [
  {
    items: [
      { id: "dashboard", label: "Home", icon: <LayoutDashboard className="h-[18px] w-[18px]" />, path: "/dashboard" },
    ],
  },
  {
    label: "Consent",
    items: [
      { id: "consent-dash", label: "Overview", icon: <Gauge className="h-[18px] w-[18px]" />, path: "/consent" },
      { id: "consent-records", label: "Records", icon: <List className="h-[18px] w-[18px]" />, path: "/consent/list" },
      { id: "consent-purposes", label: "Purposes", icon: <FolderTree className="h-[18px] w-[18px]" />, path: "/consent/purposes" },
      { id: "consent-collect", label: "Collect", icon: <Send className="h-[18px] w-[18px]" />, path: "/consent/collect" },
    ],
  },
  {
    label: "Compliance",
    items: [
      { id: "notices", label: "Notices", icon: <ScrollText className="h-[18px] w-[18px]" />, path: "/notices",
        children: [
          { id: "notices-all", label: "All Notices", icon: <List className="h-4 w-4" />, path: "/notices" },
          { id: "notices-new", label: "Create Notice", icon: <FilePlus className="h-4 w-4" />, path: "/notices/new" },
          { id: "notices-tpl", label: "Templates", icon: <Bell className="h-4 w-4" />, path: "/notices/templates" },
          { id: "notices-consent-logs", label: "Consent Logs", icon: <ClipboardList className="h-4 w-4" />, path: "/notices/consent-logs" },
        ],
      },
      { id: "rights", label: "Rights Requests", icon: <Users className="h-[18px] w-[18px]" />, path: "/rights" },
      { id: "grievances", label: "Grievances", icon: <MessageSquareWarning className="h-[18px] w-[18px]" />, path: "/grievances" },
      { id: "breach", label: "Breach", icon: <ShieldAlert className="h-[18px] w-[18px]" />, path: "/breach",
        children: [
          { id: "breach-dash", label: "Dashboard", icon: <BarChart3 className="h-4 w-4" />, path: "/breach" },
          { id: "breach-list", label: "All Incidents", icon: <List className="h-4 w-4" />, path: "/breach/list" },
          { id: "breach-new", label: "Report Incident", icon: <Plus className="h-4 w-4" />, path: "/breach/new/reports/new" },
        ],
      },
      { id: "cookies", label: "Cookie Consent", icon: <Cookie className="h-[18px] w-[18px]" />, path: "/cookies",
        children: [
          { id: "cookies-list", label: "All Banners", icon: <List className="h-4 w-4" />, path: "/cookies" },
          { id: "cookies-new", label: "Create Banner", icon: <Plus className="h-4 w-4" />, path: "/cookies/new" },
          { id: "cookies-logs", label: "Consent Logs", icon: <ClipboardList className="h-4 w-4" />, path: "/cookies/logs" },
        ],
      },
    ],
  },
  {
    label: "Governance",
    items: [
      { id: "ropa", label: "RoPA", icon: <FileText className="h-[18px] w-[18px]" />, path: "/ropa" },
      { id: "assessments", label: "PIA / DPIA", icon: <ShieldCheck className="h-[18px] w-[18px]" />, path: "/assessments" },
      { id: "vendors", label: "Vendor Risk", icon: <Boxes className="h-[18px] w-[18px]" />, path: "/vendors" },
      { id: "pbd", label: "Privacy by Design", icon: <ShieldCheck className="h-[18px] w-[18px]" />, path: "/pbd" },
      { id: "discovery", label: "Data Discovery", icon: <ScanSearch className="h-[18px] w-[18px]" />, path: "/discovery" },
      { id: "data-map", label: "Data Mapping", icon: <MapIcon className="h-[18px] w-[18px]" />, path: "/data-map" },
      { id: "integrations", label: "Integrations", icon: <Network className="h-[18px] w-[18px]" />, path: "/integrations" },
      { id: "research", label: "Research Library", icon: <Library className="h-[18px] w-[18px]" />, path: "/research" },
    ],
  },
  {
    label: "System",
    items: [
      { id: "audit", label: "Audit Log", icon: <ClipboardList className="h-[18px] w-[18px]" />, path: "/audit" },
      { id: "settings", label: "Settings", icon: <Settings className="h-[18px] w-[18px]" />, path: "/settings" },
    ],
  },
];

/* ======================== Sidebar nav item ================================ */

/** Collect every path from the nav tree for longest-prefix matching. */
function getAllNavPaths(): string[] {
  const paths: string[] = [];
  for (const g of NAV_GROUPS) {
    for (const item of g.items) {
      if (item.path) paths.push(item.path);
      if (item.children) {
        for (const child of item.children) {
          if (child.path) paths.push(child.path);
        }
      }
    }
  }
  return paths;
}
const ALL_NAV_PATHS = getAllNavPaths();

/** Return true only if this path is the longest (most specific) match. */
function isLongestMatch(itemPath: string, currentPath: string): boolean {
  const matches = currentPath === itemPath || currentPath.startsWith(itemPath + "/");
  if (!matches) return false;
  // Check no other path is a longer match
  return !ALL_NAV_PATHS.some(
    (p) => p !== itemPath && p.length > itemPath.length && (currentPath === p || currentPath.startsWith(p + "/")),
  );
}

function SidebarNavItem({
  item,
  currentPath,
  expanded,
  onToggle,
}: {
  readonly item: NavItem;
  readonly currentPath: string;
  readonly expanded: boolean;
  readonly onToggle: () => void;
}) {
  const navigate = useNavigate();
  const isActive = item.path ? isLongestMatch(item.path, currentPath) : false;
  const hasChildren = item.children && item.children.length > 0;

  const handleClick = () => {
    if (hasChildren) {
      onToggle();
    }
    if (item.path) {
      navigate(item.path);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg px-3 h-9 text-[13px] transition-all duration-200",
          isActive
            ? "bg-orange-100 text-orange-800 font-medium"
            : "text-foreground/60 hover:bg-black/[0.04] hover:text-foreground",
        )}
      >
        <span className="shrink-0 opacity-80">{item.icon}</span>
        <span className="flex-1 truncate text-left">{item.label}</span>
        {hasChildren && (
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 opacity-40 transition-transform duration-200",
              expanded && "rotate-180",
            )}
          />
        )}
      </button>

      {/* Sub-items */}
      {hasChildren && expanded && (
        <div className="ml-5 mt-0.5 flex flex-col gap-0.5 border-l border-black/[0.06] pl-2.5">
          {item.children!.map((child) => {
            const childActive = child.path ? isLongestMatch(child.path, currentPath) : false;
            return (
              <button
                key={child.id}
                type="button"
                onClick={() => child.path && navigate(child.path)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2.5 h-8 text-[12px] transition-all duration-200 w-full text-left",
                  childActive
                    ? "bg-orange-100 text-orange-800 font-medium"
                    : "text-foreground/50 hover:bg-black/[0.04] hover:text-foreground/80",
                )}
              >
                <span className="shrink-0 opacity-70">{child.icon}</span>
                <span className="truncate">{child.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ======================== Main Layout ==================================== */

export function MainLayout() {
  const { username, email, logout } = useAuth();
  const location = useLocation();
  const [expandedItems, setExpandedItems] = useState<ReadonlySet<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");

  const toggleExpanded = useCallback((id: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Derive page title from path
  const pageTitle = useMemo(() => {
    const p = location.pathname;
    if (p.startsWith("/consent")) return "Consent Management";
    if (p.startsWith("/notices") || p.startsWith("/notifications")) return "Notices & Templates";
    if (p.startsWith("/rights")) return "Rights Requests";
    if (p.startsWith("/grievances")) return "Grievances";
    if (p.startsWith("/breach")) return "Breach Management";
    if (p.startsWith("/cookies")) return "Cookie Consent";
    if (p.startsWith("/audit")) return "Audit Log";
    if (p.startsWith("/settings")) return "Settings";
    return "Dashboard";
  }, [location.pathname]);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* ---- Glass Sidebar ---- */}
      <aside className="flex w-[260px] shrink-0 flex-col glass">
        {/* Brand header */}
        <div className="flex h-16 shrink-0 items-center gap-3 px-5">
          <BrandLogoSvg size={30} />
          <div className="min-w-0">
            <p className="font-heading text-[15px] font-semibold leading-tight text-foreground">DPCMS</p>
            <p className="text-[11px] leading-tight text-foreground/40">Privacy & Consent</p>
          </div>
        </div>

        {/* Search */}
        <div className="shrink-0 px-4 mb-3">
          <div className="flex items-center gap-2 rounded-xl bg-black/[0.03] px-3 h-9 transition-all duration-200 focus-within:bg-white focus-within:shadow-sm focus-within:ring-1 focus-within:ring-black/[0.08]">
            <Search className="h-3.5 w-3.5 shrink-0 text-foreground/30" />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent border-none outline-none text-[13px] text-foreground placeholder:text-foreground/30"
            />
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 pb-3">
          {NAV_GROUPS.map((group, gIdx) => (
            <div key={gIdx} className={cn(gIdx > 0 && "mt-5")}>
              {group.label && (
                <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-wider text-foreground/30">
                  {group.label}
                </p>
              )}
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => (
                  <SidebarNavItem
                    key={item.id}
                    item={item}
                    currentPath={location.pathname}
                    expanded={expandedItems.has(item.id)}
                    onToggle={() => toggleExpanded(item.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* User footer */}
        <div className="shrink-0 border-t border-black/[0.06] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#f6d5c7] to-[#f1bbac] text-white shadow-sm">
              <User className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-foreground">{username}</p>
              <p className="truncate text-[11px] text-foreground/40">{email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Log out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-foreground/30 hover:bg-red-50 hover:text-red-500 transition-all duration-200"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* ---- Main area ---- */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar (glass) */}
        <header className="flex h-14 shrink-0 items-center justify-between px-8 bg-white/60 backdrop-blur-md border-b border-black/[0.04]">
          <h2 className="text-[15px] font-semibold text-foreground">{pageTitle}</h2>
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-foreground/50">{username}</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-8">
          <div className="animate-fade-in-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
