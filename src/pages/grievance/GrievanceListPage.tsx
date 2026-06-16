import { useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { usePagination } from "@/hooks/usePagination";
import { grievanceApi } from "@/api/grievance-api";
import type { PageResponse } from "@/types/api";
import type {
  Grievance,
  GrievanceStatus,
  GrievancePriority,
  GrievanceFilterParams,
} from "@/types/grievance";

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function isOverdue(deadline: string): boolean {
  return new Date(deadline) < new Date();
}

const STATUS_OPTIONS: readonly GrievanceStatus[] = [
  "OPEN",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
  "ESCALATED",
];

const PRIORITY_OPTIONS: readonly GrievancePriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

const priorityColors: Record<GrievancePriority, string> = {
  LOW: "bg-secondary text-foreground border-black/[0.06]",
  MEDIUM: "bg-blue-100 text-blue-800 border-blue-200",
  HIGH: "bg-amber-100 text-amber-800 border-amber-200",
  CRITICAL: "bg-red-100 text-red-800 border-red-200",
};

const columns: readonly ColumnDef<Grievance>[] = [
  { key: "ticketId", header: "Ticket ID", sortable: true },
  { key: "category", header: "Category", sortable: true },
  { key: "dpName", header: "DP Name", sortable: true },
  {
    key: "priority",
    header: "Priority",
    render: (row) => (
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${priorityColors[row.priority]}`}
      >
        {row.priority}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.status} />,
  },
  {
    key: "slaDeadline",
    header: "SLA Deadline",
    sortable: true,
    render: (row) => {
      const overdue =
        row.status !== "RESOLVED" &&
        row.status !== "CLOSED" &&
        isOverdue(row.slaDeadline);
      return (
        <span className={overdue ? "font-semibold text-red-600" : ""}>
          {formatDate(row.slaDeadline)}
          {overdue && (
            <span className="ml-1 text-xs font-bold text-red-500">OVERDUE</span>
          )}
        </span>
      );
    },
  },
  {
    key: "assignedTo",
    header: "Assigned To",
    render: (row) => row.assignedTo ?? <span className="text-foreground/30">Unassigned</span>,
  },
];

export function GrievanceListPage() {
  const navigate = useNavigate();
  const pagination = usePagination(0, 20);

  const [filters, setFilters] = useState<{
    status?: GrievanceStatus;
    priority?: GrievancePriority;
    category?: string;
    query?: string;
  }>({});

  const [sortKey, setSortKey] = useState<string>("createdAt");
  const [sortDirection, setSortDirection] = useState<"ASC" | "DESC">("DESC");

  const params: GrievanceFilterParams = {
    ...filters,
    page: pagination.page,
    size: pagination.size,
    sort: sortKey,
    direction: sortDirection,
  };

  const { data, loading } = useApi<PageResponse<Grievance>>(
    () => grievanceApi.getGrievances(params),
    [
      pagination.page,
      pagination.size,
      sortKey,
      sortDirection,
      filters.status,
      filters.priority,
      filters.category,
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
        title="Grievance Management"
        description="Track and resolve data principal grievances and complaints."
      />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Search</label>
          <input
            type="text"
            placeholder="Search by name or ticket..."
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.query ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, query: e.target.value || undefined }));
              pagination.setPage(0);
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Priority</label>
          <select
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.priority ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({
                ...prev,
                priority: (e.target.value || undefined) as GrievancePriority | undefined,
              }));
              pagination.setPage(0);
            }}
          >
            <option value="">All Priorities</option>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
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
                status: (e.target.value || undefined) as GrievanceStatus | undefined,
              }));
              pagination.setPage(0);
            }}
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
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
        emptyMessage="No grievances match your filters."
        onRowClick={(row) =>
          navigate(`/grievances/${(row as unknown as Grievance).id}`)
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
