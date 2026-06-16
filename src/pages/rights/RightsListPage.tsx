import { useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { usePagination } from "@/hooks/usePagination";
import { rightsApi } from "@/api/rights-api";
import type { PageResponse } from "@/types/api";
import type {
  RightsRequest,
  RightsRequestType,
  RightsRequestStatus,
  RightsFilterParams,
} from "@/types/rights";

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

const TYPE_OPTIONS: readonly RightsRequestType[] = [
  "ACCESS",
  "CORRECTION",
  "ERASURE",
  "NOMINATION",
  "PORTABILITY",
];

const STATUS_OPTIONS: readonly RightsRequestStatus[] = [
  "SUBMITTED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
  "ESCALATED",
];

const typeColors: Record<RightsRequestType, string> = {
  ACCESS: "bg-blue-100 text-blue-800 border-blue-200",
  CORRECTION: "bg-amber-100 text-amber-800 border-amber-200",
  ERASURE: "bg-red-100 text-red-800 border-red-200",
  NOMINATION: "bg-purple-100 text-purple-800 border-purple-200",
  PORTABILITY: "bg-teal-100 text-teal-800 border-teal-200",
};

const columns: readonly ColumnDef<RightsRequest>[] = [
  { key: "referenceId", header: "Reference ID", sortable: true },
  {
    key: "type",
    header: "Type",
    render: (row) => (
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${typeColors[row.type]}`}
      >
        {row.type}
      </span>
    ),
  },
  { key: "dpName", header: "DP Name", sortable: true },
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
        row.status !== "COMPLETED" &&
        row.status !== "REJECTED" &&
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
  {
    key: "createdAt",
    header: "Created At",
    sortable: true,
    render: (row) => formatDate(row.createdAt),
  },
];

export function RightsListPage() {
  const navigate = useNavigate();
  const pagination = usePagination(0, 20);

  const [filters, setFilters] = useState<{
    type?: RightsRequestType;
    status?: RightsRequestStatus;
    query?: string;
  }>({});

  const [sortKey, setSortKey] = useState<string>("createdAt");
  const [sortDirection, setSortDirection] = useState<"ASC" | "DESC">("DESC");

  const params: RightsFilterParams = {
    ...filters,
    page: pagination.page,
    size: pagination.size,
    sort: sortKey,
    direction: sortDirection,
  };

  const { data, loading } = useApi<PageResponse<RightsRequest>>(
    () => rightsApi.getRightsRequests(params),
    [
      pagination.page,
      pagination.size,
      sortKey,
      sortDirection,
      filters.type,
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
        title="Data Principal Rights"
        description="Manage access, correction, erasure, nomination, and portability requests."
      />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Search</label>
          <input
            type="text"
            placeholder="Search by name or reference..."
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.query ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, query: e.target.value || undefined }));
              pagination.setPage(0);
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Type</label>
          <select
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.type ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({
                ...prev,
                type: (e.target.value || undefined) as RightsRequestType | undefined,
              }));
              pagination.setPage(0);
            }}
          >
            <option value="">All Types</option>
            {TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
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
                status: (e.target.value || undefined) as RightsRequestStatus | undefined,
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
        emptyMessage="No rights requests match your filters."
        onRowClick={(row) =>
          navigate(`/rights/${(row as unknown as RightsRequest).id}`)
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
