import { useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { usePagination } from "@/hooks/usePagination";
import { consentApi } from "@/api/consent-api";
import type { PageResponse } from "@/types/api";
import type { ConsentRecord, ConsentStatus, ConsentModel, ConsentFilterParams } from "@/types/consent";

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const STATUS_OPTIONS: readonly ConsentStatus[] = ["ACTIVE", "WITHDRAWN", "EXPIRED", "PENDING", "REVOKED"];
const MODEL_OPTIONS: readonly ConsentModel[] = ["OPT_IN", "OPT_OUT", "NOTICE_ONLY", "GRANULAR"];

const columns: readonly ColumnDef<ConsentRecord>[] = [
  { key: "dpName", header: "DP Name", sortable: true },
  { key: "dpUcicId", header: "UCIC", sortable: true },
  { key: "purposeName", header: "Purpose", sortable: true },
  { key: "consentModel", header: "Model", sortable: false },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.status} />,
  },
  {
    key: "grantedAt",
    header: "Granted",
    sortable: true,
    render: (row) => formatDate(row.grantedAt),
  },
  {
    key: "expiresAt",
    header: "Expires",
    render: (row) => formatDate(row.expiresAt),
  },
];

export function ConsentListPage() {
  const navigate = useNavigate();
  const pagination = usePagination(0, 20);

  const [filters, setFilters] = useState<{
    status?: ConsentStatus;
    purposeId?: string;
    consentModel?: ConsentModel;
    dateFrom?: string;
    dateTo?: string;
    query?: string;
  }>({});

  const [sortKey, setSortKey] = useState<string>("grantedAt");
  const [sortDirection, setSortDirection] = useState<"ASC" | "DESC">("DESC");

  const params: ConsentFilterParams = {
    ...filters,
    page: pagination.page,
    size: pagination.size,
    sort: sortKey,
    direction: sortDirection,
  };

  const { data, loading } = useApi<PageResponse<ConsentRecord>>(
    () => consentApi.getConsents(params),
    [pagination.page, pagination.size, sortKey, sortDirection, filters.status, filters.purposeId, filters.consentModel, filters.dateFrom, filters.dateTo],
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

  const handleExportCsv = useCallback(() => {
    // Placeholder for CSV export functionality
    alert("CSV export is not yet implemented.");
  }, []);

  return (
    <div>
      <PageHeader
        title="Consent Records"
        description="Browse and manage consent records across data principals."
        actions={
          <Button variant="outline" onClick={handleExportCsv}>
            Export CSV
          </Button>
        }
      />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Search</label>
          <input
            type="text"
            placeholder="Search by name or UCIC..."
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.query ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, query: e.target.value || undefined }));
              pagination.setPage(0);
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Status</label>
          <select
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.status ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({
                ...prev,
                status: (e.target.value || undefined) as ConsentStatus | undefined,
              }));
              pagination.setPage(0);
            }}
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Model</label>
          <select
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.consentModel ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({
                ...prev,
                consentModel: (e.target.value || undefined) as ConsentModel | undefined,
              }));
              pagination.setPage(0);
            }}
          >
            <option value="">All Models</option>
            {MODEL_OPTIONS.map((m) => (
              <option key={m} value={m}>{m.replace(/_/g, " ")}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">From</label>
          <input
            type="date"
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.dateFrom ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, dateFrom: e.target.value || undefined }));
              pagination.setPage(0);
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">To</label>
          <input
            type="date"
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            value={filters.dateTo ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, dateTo: e.target.value || undefined }));
              pagination.setPage(0);
            }}
          />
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
        emptyMessage="No consent records match your filters."
        onRowClick={(row) => navigate(`/consent/${(row as unknown as ConsentRecord).id}`)}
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
