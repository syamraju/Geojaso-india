import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { StatCard } from "@/components/ui/stat-card";
import { consentApi } from "../api/consent-api";
import { rightsApi } from "../api/rights-api";
import { grievanceApi } from "../api/grievance-api";
import { breachApi } from "../api/breach-api";
import { noticeApi } from "../api/notice-api";
import {
  FileCheck,
  Users,
  MessageSquareWarning,
  ShieldAlert,
  ScrollText,
} from "lucide-react";

interface DashboardStats {
  readonly activeConsents: number | null;
  readonly pendingRequests: number | null;
  readonly openGrievances: number | null;
  readonly breachIncidents: number | null;
  readonly publishedNotices: number | null;
}

const cardConfigs = [
  {
    key: "activeConsents" as const,
    title: "Active Consents",
    description: "Total active consent records",
    link: "/consent/list",
    icon: FileCheck,
    iconColor: "emerald",
  },
  {
    key: "pendingRequests" as const,
    title: "Rights Requests",
    description: "Data principal rights requests",
    link: "/rights",
    icon: Users,
    iconColor: "blue",
  },
  {
    key: "openGrievances" as const,
    title: "Open Grievances",
    description: "Unresolved grievance tickets",
    link: "/grievances",
    icon: MessageSquareWarning,
    iconColor: "amber",
  },
  {
    key: "breachIncidents" as const,
    title: "Breach Incidents",
    description: "Active breach investigations",
    link: "/breach",
    icon: ShieldAlert,
    iconColor: "red",
  },
  {
    key: "publishedNotices" as const,
    title: "Published Notices",
    description: "Privacy notices in circulation",
    link: "/notices",
    icon: ScrollText,
    iconColor: "slate",
  },
];

export function DashboardPage() {
  const { username } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    activeConsents: null,
    pendingRequests: null,
    openGrievances: null,
    breachIncidents: null,
    publishedNotices: null,
  });

  useEffect(() => {
    const fetchStats = async () => {
      const results = await Promise.allSettled([
        consentApi.getConsents({ page: 0, size: 1 }),
        rightsApi.getRightsRequests({ page: 0, size: 1 }),
        grievanceApi.getGrievances({ page: 0, size: 1 }),
        breachApi.getBreachDashboard(),
        noticeApi.getNotices(),
      ]);

      setStats({
        activeConsents:
          results[0].status === "fulfilled" && results[0].value.success
            ? (results[0].value.data as { totalElements?: number })?.totalElements ??
              (Array.isArray(results[0].value.data) ? (results[0].value.data as unknown[]).length : null)
            : null,
        pendingRequests:
          results[1].status === "fulfilled" && results[1].value.success
            ? (results[1].value.data as { totalElements?: number })?.totalElements ??
              (Array.isArray(results[1].value.data) ? (results[1].value.data as unknown[]).length : null)
            : null,
        openGrievances:
          results[2].status === "fulfilled" && results[2].value.success
            ? (results[2].value.data as { totalElements?: number })?.totalElements ??
              (Array.isArray(results[2].value.data) ? (results[2].value.data as unknown[]).length : null)
            : null,
        breachIncidents:
          results[3].status === "fulfilled" && results[3].value.success
            ? (results[3].value.data as { totalIncidents?: number })?.totalIncidents ?? null
            : null,
        publishedNotices:
          results[4].status === "fulfilled" && results[4].value.success && Array.isArray(results[4].value.data)
            ? (results[4].value.data as unknown[]).length
            : null,
      });
    };

    fetchStats();
  }, []);

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <div className="mb-5">
        <h1 className="text-[20px] font-semibold leading-6 text-foreground">
          Welcome back, {username}
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          DPCMS Admin Dashboard &mdash; Data Privacy &amp; Consent Management
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cardConfigs.map((card) => {
          const Icon = card.icon;
          const value = stats[card.key];

          return (
            <StatCard
              key={card.key}
              icon={<Icon className="h-4 w-4" />}
              value={value ?? "—"}
              label={card.title}
              description={card.description}
              iconColor={card.iconColor}
              onClick={() => navigate(card.link)}
            />
          );
        })}
      </div>
    </div>
  );
}
