import { useState } from "react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { useApi } from "@/hooks/useApi";
import { cookieBannerApi } from "@/api/cookie-api";
import type { CookieConsentLog, CookieBanner } from "@/types/cookie";
import type { PageResponse } from "@/types/api";
import { BarChart3, CheckCircle2, XCircle } from "lucide-react";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CookieConsentLogPage() {
  const navigate = useNavigate();
  const [filterBanner, setFilterBanner] = useState<string>("");
  const [page, setPage] = useState(0);

  const { data: banners } = useApi<CookieBanner[]>(
    () => cookieBannerApi.getBanners(),
    [],
  );

  const { data: logsPage, loading } = useApi<PageResponse<CookieConsentLog>>(
    () => cookieBannerApi.getConsentLogs({ bannerId: filterBanner || undefined, page, size: 15 }),
    [filterBanner, page],
  );

  const logs = logsPage?.content ?? [];
  const totalPages = logsPage?.totalPages ?? 1;

  return (
    <div>
      <PageHeader
        title="Cookie Consent Logs"
        description="Track visitor cookie consent decisions across your websites."
        actions={
          <Button variant="outline" onClick={() => navigate("/cookies")}>
            Back to Banners
          </Button>
        }
      />

      {/* Filters */}
      <div className="mb-4 flex items-end gap-3 rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground/50">Filter by Banner</label>
          <select
            className="h-9 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none"
            value={filterBanner}
            onChange={(e) => { setFilterBanner(e.target.value); setPage(0); }}
          >
            <option value="">All Banners</option>
            {(banners ?? []).map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        {filterBanner && (
          <Button variant="ghost" size="sm" onClick={() => { setFilterBanner(""); setPage(0); }}>
            Clear
          </Button>
        )}
      </div>

      {/* Stats */}
      {logsPage && (
        <div className="mb-4 grid grid-cols-3 gap-4">
          <StatCard
            icon={<BarChart3 className="h-4 w-4" />}
            value={logsPage.totalElements}
            label="Total Consent Events"
            iconColor="indigo"
          />
          <StatCard
            icon={<CheckCircle2 className="h-4 w-4" />}
            value={logs.filter((l) => l.consentGiven).length}
            label="Accepted (this page)"
            iconColor="green"
          />
          <StatCard
            icon={<XCircle className="h-4 w-4" />}
            value={logs.filter((l) => !l.consentGiven).length}
            label="Rejected (this page)"
            iconColor="red"
          />
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-black/[0.1] bg-white p-8 text-center">
          <p className="text-foreground/50">No consent logs found.</p>
        </div>
      ) : (
        <div className="rounded-lg border border-black/[0.06] bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] bg-zinc-50/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">Banner</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">Domain</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">Consent</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">Accepted</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">Rejected</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-foreground/50 uppercase tracking-wider">Visitor</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-black/[0.04] hover:bg-zinc-50/50 transition">
                    <td className="px-4 py-3 text-xs text-foreground/70 whitespace-nowrap">
                      {formatDate(log.consentedAt)}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-foreground">
                      {log.bannerName}
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground/60">
                      {log.domain}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          log.consentGiven
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {log.consentGiven ? "Accepted" : "Rejected"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {log.acceptedCategories.map((c) => (
                          <span key={c} className="rounded bg-green-50 px-1.5 py-0.5 text-[10px] text-green-700 border border-green-200">
                            {c}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {log.rejectedCategories.map((c) => (
                          <span key={c} className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] text-red-600 border border-red-200">
                            {c}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[10px] text-foreground/40 font-mono">
                      {log.visitorId.slice(0, 12)}...
                    </td>
                  </tr>
                ))}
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
