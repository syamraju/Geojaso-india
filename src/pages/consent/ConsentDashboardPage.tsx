import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/StatusBadge";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useApi } from "@/hooks/useApi";
import { consentApi } from "@/api/consent-api";
import type { PageResponse } from "@/types/api";
import type { ConsentRecord } from "@/types/consent";
import { Hash, CheckCircle2, XCircle, Clock, TrendingUp, TrendingDown } from "lucide-react";

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const recentColumns: readonly ColumnDef<ConsentRecord>[] = [
  { key: "dpName", header: "Data Principal", sortable: false },
  { key: "dpUcicId", header: "UCIC", sortable: false },
  { key: "purposeName", header: "Purpose", sortable: false },
  { key: "consentModel", header: "Model", sortable: false },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.status} />,
  },
  {
    key: "grantedAt",
    header: "Granted",
    render: (row) => formatDate(row.grantedAt),
  },
];

export function ConsentDashboardPage() {
  const navigate = useNavigate();

  const { data: recentData, loading } = useApi<PageResponse<ConsentRecord>>(
    () => consentApi.getConsents({ page: 0, size: 20, sort: "createdAt", direction: "DESC" }),
    [],
  );

  const recentConsents = recentData?.content ?? [];
  const totalElements = recentData?.totalElements ?? 0;

  if (loading && !recentData) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading consent dashboard..." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Consent Management"
        description="Overview of consent records and activity across the system."
      />

      {/* Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Hash className="h-4 w-4" />}
          label="Total Consents"
          value={totalElements}
          iconColor="indigo"
        />
        <StatCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Active Consents"
          value="--"
          trend={{ direction: "up", percentage: 12 }}
          iconColor="green"
        />
        <StatCard
          icon={<XCircle className="h-4 w-4" />}
          label="Withdrawn"
          value="--"
          trend={{ direction: "down", percentage: 3 }}
          iconColor="red"
        />
        <StatCard
          icon={<Clock className="h-4 w-4" />}
          label="Expired"
          value="--"
          iconColor="yellow"
        />
      </div>

      {/* Charts Section */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex h-64 items-center justify-center rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <div className="text-center text-foreground/30">
            <p className="text-sm font-medium">Consents by Purpose</p>
            <p className="mt-1 text-xs">Bar chart placeholder - integrate charting library</p>
          </div>
        </div>
        <div className="flex h-64 items-center justify-center rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <div className="text-center text-foreground/30">
            <p className="text-sm font-medium">Consent Trend Over Time</p>
            <p className="mt-1 text-xs">Line chart placeholder - integrate charting library</p>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Average Consent Rate"
          value="--"
          iconColor="teal"
        />
        <StatCard
          icon={<TrendingDown className="h-4 w-4" />}
          label="Withdrawal Rate"
          value="--"
          iconColor="rose"
        />
      </div>

      {/* Recent Activity */}
      <div>
        <h2 className="mb-3 text-lg font-semibold text-foreground">Recent Consent Activity</h2>
        <DataTable
          columns={recentColumns}
          data={recentConsents as unknown as Record<string, unknown>[]}
          loading={loading}
          emptyMessage="No recent consent activity."
          onRowClick={(row) => navigate(`/consent/${(row as unknown as ConsentRecord).id}`)}
        />
      </div>
    </div>
  );
}
