import { useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { usePagination } from "@/hooks/usePagination";
import { breachApi } from "@/api/breach-api";
import type { PageResponse } from "@/types/api";
import type {
  BreachIncident,
  BreachSeverity,
  BreachStatus,
  BreachFilterParams,
} from "@/types/breach";

function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const SEVERITY_OPTIONS: readonly BreachSeverity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
const STATUS_OPTIONS: readonly BreachStatus[] = [
  "DETECTED",
  "INVESTIGATING",
  "CONTAINED",
  "RESOLVED",
  "CLOSED",
];

const severityColors: Record<BreachSeverity, string> = {
  CRITICAL: "bg-red-100 text-red-800 border-red-200",
  HIGH: "bg-amber-100 text-amber-800 border-amber-200",
  MEDIUM: "bg-blue-100 text-blue-800 border-blue-200",
  LOW: "bg-secondary text-foreground border-black/[0.06]",
};

const columns: readonly ColumnDef<BreachIncident>[] = [
  { key: "title", header: "Title", sortable: true },
  {
    key: "severity",
    header: "Severity",
    render: (row) => (
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${severityColors[row.severity]}`}
      >
        {row.severity}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.status} />,
  },
  {
    key: "detectedAt",
    header: "Detected At",
    sortable: true,
    render: (row) => formatDateTime(row.detectedAt),
  },
  {
    key: "affectedDpCount",
    header: "Affected Count",
    sortable: true,
    render: (row) => (row.affectedDpCount ?? 0).toLocaleString(),
  },
  {
    key: "reportedCertInAt",
    header: "CERT-In Reported?",
    render: (row) =>
      row.reportedCertInAt ? (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
            <path d="M20 6L9 17l-5-5" />
          </svg>
          Yes
        </span>
      ) : (
        <span className="text-xs text-foreground/30">No</span>
      ),
  },
  {
    key: "reportedDpbAt",
    header: "DPB Reported?",
    render: (row) =>
      row.reportedDpbAt ? (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
            <path d="M20 6L9 17l-5-5" />
          </svg>
          Yes
        </span>
      ) : (
        <span className="text-xs text-foreground/30">No</span>
      ),
  },
];

export function BreachListPage() {
  const navigate = useNavigate();
  const pagination = usePagination(0, 20);

  const [filters, setFilters] = useState<{
    severity?: BreachSeverity;
    status?: BreachStatus;
    query?: string;
  }>({});

  const [sortKey, setSortKey] = useState<string>("detectedAt");
  const [sortDirection, setSortDirection] = useState<"ASC" | "DESC">("DESC");

  const params: BreachFilterParams = {
    ...filters,
    page: pagination.page,
    size: pagination.size,
    sort: sortKey,
    direction: sortDirection,
  };

  const { data, loading } = useApi<PageResponse<BreachIncident>>(
    () => breachApi.getBreaches(params),
    [
      pagination.page,
      pagination.size,
      sortKey,
      sortDirection,
      filters.severity,
      filters.status,
      filters.query,
    ],
  );

  const handleSort = useCallback(
    (key: string) => {
      if (sortKey === key) {
        setSortDirection((prev) => (prev === "ASC" ? "DESC" : "ASC"));
      } else {
        setSortKey(key);
        setSortDirection("ASC");
      }
      pagination.setPage(0);
    },
    [sortKey, pagination],
  );

  return (
    <div>
      <PageHeader
        title="Breach Incidents"
        description="All recorded data breach incidents."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/breach")}>
              Dashboard
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Search</label>
          <input
            type="text"
            placeholder="Search by title..."
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.query ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, query: e.target.value || undefined }));
              pagination.setPage(0);
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Severity</label>
          <select
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.severity ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({
                ...prev,
                severity: (e.target.value || undefined) as BreachSeverity | undefined,
              }));
              pagination.setPage(0);
            }}
          >
            <option value="">All Severities</option>
            {SEVERITY_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Status</label>
          <select
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.status ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({
                ...prev,
                status: (e.target.value || undefined) as BreachStatus | undefined,
              }));
              pagination.setPage(0);
            }}
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setFilters({});
            pagination.reset();
          }}
        >
          Clear Filters
        </Button>
      </div>

      {/* Table */}
      <DataTable
        columns={columns}
        data={(data?.content ?? []) as unknown as Record<string, unknown>[]}
        loading={loading}
        emptyMessage="No breach incidents match your filters."
        onRowClick={(row) =>
          navigate(`/breach/${(row as unknown as BreachIncident).id}`)
        }
        sortKey={sortKey}
        sortDirection={sortDirection}
        onSort={handleSort}
        page={pagination.page}
        totalPages={data?.totalPages}
        totalElements={data?.totalElements}
        onPageChange={pagination.setPage}
      />
    </div>
  );
}
