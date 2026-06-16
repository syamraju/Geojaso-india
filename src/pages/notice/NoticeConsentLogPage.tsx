import { useState } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { useApi } from "@/hooks/useApi";
import { noticeConsentApi } from "@/api/notice-consent-api";
import type { NoticeConsentLog } from "@/types/notice";
import type { PageResponse } from "@/types/api";
import {
  FileText,
  Download,
  ChevronDown,
  ChevronUp,
  Phone,
  BarChart3,
  TrendingUp,
  CheckCircle2,
  XCircle,
  User,
} from "lucide-react";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NoticeConsentLogPage() {
  const navigate = useNavigate();
  const [filterNotice, setFilterNotice] = useState<string>("");
  const [page, setPage] = useState(0);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Load unique notice names for the filter dropdown
  const { data: noticeNames } = useApi(
    () => noticeConsentApi.getNoticeNames(),
    [],
  );

  // Load consent logs
  const { data: logsPage, loading } = useApi<PageResponse<NoticeConsentLog>>(
    () => noticeConsentApi.getLogs({ noticeId: filterNotice || undefined, page, size: 15 }),
    [filterNotice, page],
  );

  const logs = logsPage?.content ?? [];
  const totalPages = logsPage?.totalPages ?? 1;

  const accepted = logs.filter((l) => l.consentGiven).length;
  const rejected = logs.filter((l) => !l.consentGiven).length;

  const handleExport = () => {
    const rows = [
      ["Date", "Notice", "Phone", "Consent", "Accepted Purposes", "Rejected Purposes", "Collected Data"].join(","),
      ...logs.map((l) =>
        [
          `"${formatDate(l.consentedAt)}"`,
          `"${l.noticeTitle}"`,
          `"${l.dpName}"`,
          l.consentGiven ? "Accepted" : "Declined",
          `"${l.acceptedPurposes.map((p) => p.name).join("; ")}"`,
          `"${l.rejectedPurposes.map((p) => p.name).join("; ")}"`,
          `"${l.collectedData ? Object.entries(l.collectedData).map(([k, v]) => `${k}: ${v}`).join("; ") : ""}"`,
        ].join(","),
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `notice-consent-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        title="Notice Consent Logs"
        description="Track consent decisions collected through privacy notices shared with data principals."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExport} disabled={logs.length === 0}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button variant="outline" onClick={() => navigate("/notices")}>
              Back to Notices
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="mb-4 flex items-end gap-3 rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Filter by Notice</label>
          <select
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none"
            value={filterNotice}
            onChange={(e) => { setFilterNotice(e.target.value); setPage(0); }}
          >
            <option value="">All Notices</option>
            {(noticeNames ?? []).map((n) => (
              <option key={n.id} value={n.id}>{n.title}</option>
            ))}
          </select>
        </div>
        {filterNotice && (
          <Button variant="ghost" size="sm" onClick={() => { setFilterNotice(""); setPage(0); }}>
            Clear
          </Button>
        )}
      </div>

      {/* Stats */}
      {logsPage && (
        <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard
            icon={<BarChart3 className="h-4 w-4" />}
            value={logsPage.totalElements}
            label="Total Consent Events"
            iconColor="indigo"
          />
          <StatCard
            icon={<CheckCircle2 className="h-4 w-4" />}
            value={accepted}
            label="Accepted (this page)"
            iconColor="green"
          />
          <StatCard
            icon={<XCircle className="h-4 w-4" />}
            value={rejected}
            label="Declined (this page)"
            iconColor="red"
          />
          <StatCard
            icon={<TrendingUp className="h-4 w-4" />}
            value={logsPage.totalElements > 0
              ? `${Math.round((accepted / (accepted + rejected || 1)) * 100)}%`
              : "—"}
            label="Acceptance Rate"
            iconColor="teal"
          />
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-black/[0.1] bg-white p-12 text-center">
          <FileText className="mx-auto mb-3 h-10 w-10 text-foreground/20" />
          <p className="text-sm font-medium text-foreground/60">No consent logs yet</p>
          <p className="mt-1 text-xs text-foreground/40">
            Consent logs appear here when data principals respond to your privacy notices.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-black/[0.06] bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] bg-zinc-50/50">
                  <th className="w-8 px-2 py-3" />
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">
                    Notice
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">
                    Data Principal
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">
                    Consent
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">
                    Accepted Purposes
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">
                    Rejected Purposes
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.flatMap((log) => {
                  const isExpanded = expandedRow === log.id;
                  const hasDetail = log.collectedData && Object.keys(log.collectedData).length > 0;
                  const rows = [
                    <tr key={log.id} className="group">
                      <td className="border-b border-black/[0.04] px-2 py-3">
                        {hasDetail && (
                          <button
                            type="button"
                            onClick={() => setExpandedRow(isExpanded ? null : log.id)}
                            className="flex h-6 w-6 items-center justify-center rounded text-foreground/30 hover:bg-zinc-100 hover:text-foreground/60 transition"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </td>
                      <td className="border-b border-black/[0.04] px-4 py-3 text-xs text-foreground/70 whitespace-nowrap">
                        {formatDate(log.consentedAt)}
                      </td>
                      <td className="border-b border-black/[0.04] px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-foreground/30" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-foreground">
                              {log.noticeTitle}
                            </p>
                            <p className="text-[10px] text-foreground/40 font-mono">
                              {log.noticeCode}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="border-b border-black/[0.04] px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-foreground/30" />
                          <span className="text-xs text-foreground/70">{log.dpName}</span>
                        </div>
                      </td>
                      <td className="border-b border-black/[0.04] px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            log.consentGiven
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {log.consentGiven ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {log.consentGiven ? "Accepted" : "Declined"}
                        </span>
                      </td>
                      <td className="border-b border-black/[0.04] px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {log.acceptedPurposes.length > 0 ? (
                            log.acceptedPurposes.map((p) => (
                              <span
                                key={p.id}
                                className="rounded bg-green-50 px-1.5 py-0.5 text-[10px] text-green-700 border border-green-200"
                              >
                                {p.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-[10px] text-foreground/30">None</span>
                          )}
                        </div>
                      </td>
                      <td className="border-b border-black/[0.04] px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {log.rejectedPurposes.length > 0 ? (
                            log.rejectedPurposes.map((p) => (
                              <span
                                key={p.id}
                                className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] text-red-600 border border-red-200"
                              >
                                {p.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-[10px] text-foreground/30">None</span>
                          )}
                        </div>
                      </td>
                    </tr>,
                  ];

                  if (isExpanded && hasDetail) {
                    rows.push(
                      <tr key={`${log.id}-detail`} className="bg-zinc-50/50">
                        <td colSpan={7} className="border-b border-black/[0.06] px-6 py-3">
                          <div className="flex items-start gap-3">
                            <User className="mt-0.5 h-4 w-4 shrink-0 text-foreground/30" />
                            <div>
                              <p className="text-[11px] font-medium text-foreground/60 mb-2">
                                Collected Information
                              </p>
                              <div className="grid grid-cols-2 gap-x-8 gap-y-1.5">
                                {Object.entries(log.collectedData!).map(([key, value]) => (
                                  <div key={key} className="flex gap-2">
                                    <span className="text-[11px] text-foreground/40">{key}:</span>
                                    <span className="text-[11px] font-medium text-foreground/70">{value}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>,
                    );
                  }

                  return rows;
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-black/[0.06] px-4 py-3">
              <p className="text-xs text-foreground/50">
                Page {page + 1} of {totalPages} ({logsPage?.totalElements} total)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
