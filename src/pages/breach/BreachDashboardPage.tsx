import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/ui/stat-card";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { breachApi } from "@/api/breach-api";
import type { BreachDashboardData } from "@/types/breach";
import { Shield, AlertTriangle, Search, Clock, Activity } from "lucide-react";

export function BreachDashboardPage() {
  const navigate = useNavigate();

  const { data: dashboard, loading, error } = useApi<BreachDashboardData>(
    () => breachApi.getBreachDashboard(),
    [],
  );

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const emptyDashboard: BreachDashboardData = {
    totalIncidents: 0,
    bySeverity: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
    byStatus: {},
    avgResolutionDays: 0,
  };

  const d = (error || !dashboard) ? emptyDashboard : dashboard;

  const criticalCount = d.bySeverity?.CRITICAL ?? 0;
  const highCount = d.bySeverity?.HIGH ?? 0;
  const mediumCount = d.bySeverity?.MEDIUM ?? 0;
  const lowCount = d.bySeverity?.LOW ?? 0;
  const openInvestigations =
    (d.byStatus?.DETECTED ?? 0) + (d.byStatus?.INVESTIGATING ?? 0);

  return (
    <div>
      <PageHeader
        title="Breach Management"
        description="Monitor and respond to data breach incidents."
        actions={
          <Button
            className="bg-red-600 hover:bg-red-700"
            onClick={() => navigate("/breach/list")}
          >
            View All Incidents
          </Button>
        }
      />

      {/* Stats Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <StatCard
          icon={<Shield className="h-4 w-4" />}
          label="Total Incidents"
          value={d.totalIncidents}
          iconColor="slate"
        />
        <StatCard
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Critical"
          value={criticalCount}
          iconColor="red"
        />
        <StatCard
          icon={<AlertTriangle className="h-4 w-4" />}
          label="High"
          value={highCount}
          iconColor="amber"
        />
        <StatCard
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Medium"
          value={mediumCount}
          iconColor="yellow"
        />
        <StatCard
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Low"
          value={lowCount}
          iconColor="zinc"
        />
        <StatCard
          icon={<Search className="h-4 w-4" />}
          label="Open Investigations"
          value={openInvestigations}
          iconColor="blue"
        />
      </div>

      {/* Avg Resolution */}
      <div className="mb-6">
        <StatCard
          icon={<Clock className="h-4 w-4" />}
          label="Average Resolution Time"
          value={d.avgResolutionDays > 0
            ? `${d.avgResolutionDays.toFixed(1)} days`
            : "N/A"}
          description={d.avgResolutionDays > 0 ? "" : "No resolved incidents yet"}
          iconColor="violet"
        />
      </div>

      {/* Status Breakdown */}
      <div className="mb-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Status Breakdown</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {Object.entries(d.byStatus ?? {}).map(([status, count]) => (
            <StatCard
              key={status}
              icon={<Activity className="h-4 w-4" />}
              value={count as number}
              label={status.replace(/_/g, " ")}
              iconColor="gray"
            />
          ))}
        </div>
      </div>

      <div className="text-center">
        <Button variant="outline" onClick={() => navigate("/breach/list")}>
          View All Breach Incidents
        </Button>
      </div>
    </div>
  );
}
