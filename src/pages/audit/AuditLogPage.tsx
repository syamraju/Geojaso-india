import { useState, useCallback } from "react";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { usePagination } from "@/hooks/usePagination";
import { auditApi, type AuditLogEntry, type AuditFilterParams } from "@/api/audit-api";
import type { PageResponse } from "@/types/api";
import { Download, Search, RotateCcw } from "lucide-react";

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

const ACTION_OPTIONS = ["CREATE", "UPDATE", "DELETE", "LOGIN", "LOGOUT", "EXPORT", "VIEW"] as const;
const MODULE_OPTIONS = ["CONSENT", "RIGHTS", "GRIEVANCE", "BREACH", "NOTICE", "USER", "SETTINGS", "AUTH"] as const;

const actionColors: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700",
  UPDATE: "bg-blue-50 text-blue-700",
  DELETE: "bg-red-50 text-red-600",
  LOGIN: "bg-amber-50 text-amber-700",
  LOGOUT: "bg-secondary text-foreground/50",
  EXPORT: "bg-purple-50 text-purple-700",
  VIEW: "bg-secondary text-foreground/50",
};

const columns: readonly ColumnDef<AuditLogEntry>[] = [
  {
    key: "performedAt",
    header: "Timestamp",
    sortable: true,
    width: "180px",
    render: (row) => (
      <span className="text-[13px] text-foreground/70">{formatDateTime(row.performedAt)}</span>
    ),
  },
  {
    key: "action",
    header: "Action",
    width: "120px",
    render: (row) => (
      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-medium ${actionColors[row.action] ?? "bg-secondary text-foreground/50"}`}>
        {row.action}
      </span>
    ),
  },
  {
    key: "module",
    header: "Module",
    width: "120px",
    render: (row) => (
      <span className="text-[13px] font-medium text-foreground">{row.module}</span>
    ),
  },
  {
    key: "entityType",
    header: "Entity",
    render: (row) => (
      <div className="flex flex-col">
        <span className="text-[13px] text-foreground">{row.entityType}</span>
        <span className="text-[11px] text-foreground/40 font-mono">{row.entityId}</span>
      </div>
    ),
  },
  {
    key: "performedBy",
    header: "User",
    sortable: true,
    render: (row) => (
      <span className="text-[13px] text-foreground">{row.performedBy}</span>
    ),
  },
  {
    key: "ipAddress",
    header: "IP Address",
    width: "140px",
    render: (row) => (
      <span className="text-[12px] font-mono text-foreground/50">{row.ipAddress}</span>
    ),
  },
  {
    key: "details",
    header: "Details",
    render: (row) => (
      <span className="text-[13px] text-foreground/60 truncate max-w-[200px] block">
        {row.details ?? "-"}
      </span>
    ),
  },
];

export function AuditLogPage() {
  const { page, setPage, paginationParams } = usePagination(0, 20);

  const [filters, setFilters] = useState<AuditFilterParams>({
    action: undefined,
    entityType: undefined,
    performedBy: undefined,
    from: undefined,
    to: undefined,
  });

  const [sortKey, setSortKey] = useState("performedAt");
  const [sortDir, setSortDir] = useState<"ASC" | "DESC">("DESC");

  const queryParams: AuditFilterParams = {
    ...paginationParams,
    ...filters,
    sort: sortKey,
    direction: sortDir,
  };

  const { data, loading, refetch } = useApi<PageResponse<AuditLogEntry>>(
    () => auditApi.getAuditLogs(queryParams),
    [page, sortKey, sortDir, filters.action, filters.entityType, filters.performedBy, filters.from, filters.to],
  );

  const handleSort = useCallback((key: string) => {
    setSortDir((prev) => (sortKey === key && prev === "ASC" ? "DESC" : "ASC"));
    setSortKey(key);
    setPage(0);
  }, [sortKey, setPage]);

  const updateFilter = useCallback((key: keyof AuditFilterParams, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value || undefined }));
    setPage(0);
  }, [setPage]);

  const clearFilters = useCallback(() => {
    setFilters({
      action: undefined,
      entityType: undefined,
      performedBy: undefined,
      from: undefined,
      to: undefined,
    });
    setPage(0);
  }, [setPage]);

  const handleExport = useCallback(async () => {
    const result = await auditApi.exportAuditLogs(queryParams);
    if (result.success && result.data?.url) {
      window.open(result.data.url, "_blank");
    }
  }, [queryParams]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Audit Log"
        description="Track all system activities and user actions across the platform."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={refetch}>
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5 mr-1" />
              Export CSV
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="mb-4 rounded-xl border border-black/[0.06] card-gradient p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {/* Search by user */}
          <div>
            <label className="mb-1 block text-[11px] font-medium text-foreground/40 uppercase tracking-wider">User</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-foreground/30" />
              <input
                type="text"
                placeholder="Search user..."
                value={filters.performedBy ?? ""}
                onChange={(e) => updateFilter("performedBy", e.target.value)}
                className="h-9 w-full rounded-lg border border-black/[0.08] bg-white pl-8 pr-3 text-sm transition-all duration-200 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
              />
            </div>
          </div>

          {/* Action filter */}
          <div>
            <label className="mb-1 block text-[11px] font-medium text-foreground/40 uppercase tracking-wider">Action</label>
            <select
              value={filters.action ?? ""}
              onChange={(e) => updateFilter("action", e.target.value)}
              className="h-9 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-sm transition-all duration-200 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            >
              <option value="">All Actions</option>
              {ACTION_OPTIONS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          {/* Module filter */}
          <div>
            <label className="mb-1 block text-[11px] font-medium text-foreground/40 uppercase tracking-wider">Module</label>
            <select
              value={filters.entityType ?? ""}
              onChange={(e) => updateFilter("entityType", e.target.value)}
              className="h-9 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-sm transition-all duration-200 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            >
              <option value="">All Modules</option>
              {MODULE_OPTIONS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* Date from */}
          <div>
            <label className="mb-1 block text-[11px] font-medium text-foreground/40 uppercase tracking-wider">From</label>
            <input
              type="date"
              value={filters.from ?? ""}
              onChange={(e) => updateFilter("from", e.target.value)}
              className="h-9 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-sm transition-all duration-200 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
          </div>

          {/* Date to */}
          <div>
            <label className="mb-1 block text-[11px] font-medium text-foreground/40 uppercase tracking-wider">To</label>
            <input
              type="date"
              value={filters.to ?? ""}
              onChange={(e) => updateFilter("to", e.target.value)}
              className="h-9 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-sm transition-all duration-200 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>

        {(filters.action || filters.entityType || filters.performedBy || filters.from || filters.to) && (
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 text-[12px] text-primary hover:underline"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={data?.content ?? []}
        loading={loading}
        emptyMessage="No audit log entries found."
        sortKey={sortKey}
        sortDirection={sortDir}
        onSort={handleSort}
        page={page}
        totalPages={data?.totalPages ?? 0}
        totalElements={data?.totalElements ?? 0}
        onPageChange={setPage}
        storageKey="audit_log"
      />
    </div>
  );
}
