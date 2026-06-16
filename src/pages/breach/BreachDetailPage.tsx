import { useState, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { useApi, useMutation } from "@/hooks/useApi";
import { breachApi } from "@/api/breach-api";
import { cn } from "@/lib/utils";
import { downloadReport } from "@/utils/breach-report-generator";
import type { BreachIncident, BreachReport, BreachStatus } from "@/types/breach";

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

const severityColors: Record<string, string> = {
  CRITICAL: "bg-red-100 text-red-800 border-red-200",
  HIGH: "bg-amber-100 text-amber-800 border-amber-200",
  MEDIUM: "bg-blue-100 text-blue-800 border-blue-200",
  LOW: "bg-secondary text-foreground border-black/[0.06]",
};

const STATUS_TRANSITIONS: Record<string, readonly BreachStatus[]> = {
  DETECTED: ["INVESTIGATING"],
  INVESTIGATING: ["DETECTED", "CONTAINED"],
  CONTAINED: ["INVESTIGATING", "RESOLVED"],
  RESOLVED: ["CONTAINED", "CLOSED"],
  CLOSED: ["RESOLVED"],
};

const TIMELINE_STEPS: readonly BreachStatus[] = [
  "DETECTED",
  "INVESTIGATING",
  "CONTAINED",
  "RESOLVED",
  "CLOSED",
];

function CertInSlaTimer({ detectedAt, reportedAt }: { readonly detectedAt: string; readonly reportedAt: string | null }) {
  const { label, colorClass } = useMemo(() => {
    if (reportedAt) {
      return { label: "Reported to CERT-In", colorClass: "text-green-700 bg-emerald-50 border-green-300" };
    }

    const detected = new Date(detectedAt);
    const deadline = new Date(detected.getTime() + 6 * 60 * 60 * 1000); // 6 hours
    const now = new Date();
    const diffMs = deadline.getTime() - now.getTime();

    if (diffMs <= 0) {
      return { label: "CERT-In OVERDUE", colorClass: "text-red-700 bg-red-100 border-red-400 font-bold animate-pulse" };
    }

    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const timeLabel = `${hours}h ${minutes}m to CERT-In deadline`;

    if (diffMs <= 2 * 60 * 60 * 1000) {
      return { label: timeLabel, colorClass: "text-red-700 bg-red-50 border-red-300 font-semibold" };
    }
    if (diffMs <= 4 * 60 * 60 * 1000) {
      return { label: timeLabel, colorClass: "text-amber-700 bg-amber-50 border-amber-300" };
    }
    return { label: timeLabel, colorClass: "text-green-700 bg-emerald-50 border-green-300" };
  }, [detectedAt, reportedAt]);

  return (
    <div className={`inline-flex items-center rounded-lg border px-4 py-2 text-sm ${colorClass}`}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 h-4 w-4">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
      </svg>
      {label}
    </div>
  );
}

function StatusTimeline({ currentStatus }: { readonly currentStatus: BreachStatus }) {
  const currentIdx = TIMELINE_STEPS.indexOf(currentStatus);

  return (
    <div className="flex items-center gap-0">
      {TIMELINE_STEPS.map((step, idx) => {
        const isCompleted = idx <= currentIdx;
        const isCurrent = idx === currentIdx;

        return (
          <div key={step} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold",
                  isCompleted
                    ? "border-primary bg-primary text-white"
                    : "border-black/[0.08] bg-white text-foreground/30",
                  isCurrent && "ring-2 ring-primary/30",
                )}
              >
                {isCompleted ? (
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                ) : (
                  idx + 1
                )}
              </div>
              <span
                className={cn(
                  "mt-1 text-[10px] font-medium",
                  isCompleted ? "text-primary" : "text-foreground/30",
                )}
              >
                {step}
              </span>
            </div>
            {idx < TIMELINE_STEPS.length - 1 && (
              <div
                className={cn(
                  "mx-1 h-0.5 w-8 md:w-12",
                  idx < currentIdx ? "bg-primary" : "bg-secondary/80",
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function BreachDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [newStatus, setNewStatus] = useState<BreachStatus | "">("");
  const [statusNotes, setStatusNotes] = useState("");

  const { data: incident, loading, error, refetch } = useApi<BreachIncident>(
    () => breachApi.getBreach(id!),
    [id],
  );

  const { data: reports, loading: reportsLoading, refetch: refetchReports } =
    useApi<readonly BreachReport[]>(
      () => breachApi.getBreachReports(id!),
      [id],
    );

  const { mutate: doUpdateStatus, loading: updating } = useMutation(
    (params: { status: string; notes: string }) =>
      breachApi.updateBreachStatus(id!, params.status, params.notes),
  );

  const { mutate: doGenCertIn, loading: generatingCertIn } = useMutation(
    (_: void) => breachApi.generateCertInReport(id!),
  );

  const { mutate: doGenDpb, loading: generatingDpb } = useMutation(
    (_: void) => breachApi.generateDpbReport(id!),
  );

  const { mutate: doSubmitReport, loading: submittingReport } = useMutation(
    (reportId: string) => breachApi.submitReport(id!, reportId),
  );

  const handleStatusUpdate = useCallback(async () => {
    if (!newStatus || !statusNotes.trim()) return;
    const result = await doUpdateStatus({ status: newStatus, notes: statusNotes });
    if (result.success) {
      setNewStatus("");
      setStatusNotes("");
      refetch();
    }
  }, [newStatus, statusNotes, doUpdateStatus, refetch]);

  const handleGenerateCertIn = useCallback(async () => {
    const result = await doGenCertIn(undefined as unknown as void);
    if (result.success) {
      refetchReports();
      refetch();
      // Auto-download the report
      if (incident) downloadReport(incident, "CERT_IN");
    }
  }, [doGenCertIn, refetchReports, refetch, incident]);

  const handleGenerateDpb = useCallback(async () => {
    const result = await doGenDpb(undefined as unknown as void);
    if (result.success) {
      refetchReports();
      refetch();
      // Auto-download the report
      if (incident) downloadReport(incident, "DPB");
    }
  }, [doGenDpb, refetchReports, refetch, incident]);

  const handleSubmitReport = useCallback(
    async (reportId: string) => {
      const result = await doSubmitReport(reportId);
      if (result.success) {
        refetchReports();
        refetch();
      }
    },
    [doSubmitReport, refetchReports, refetch],
  );

  const availableTransitions = incident
    ? STATUS_TRANSITIONS[incident.status] ?? []
    : [];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading breach details..." />
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-red-700">{error ?? "Breach incident not found."}</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/breach")}>
          Back to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={incident.title}
        description={`Detected: ${formatDateTime(incident.detectedAt)} | Source: ${incident.sourceType}`}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/breach")}>
              Dashboard
            </Button>
            <Button variant="outline" onClick={() => navigate("/breach/list")}>
              All Incidents
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate(`/breach/${id}/reports/new`)}
            >
              New Report
            </Button>
          </div>
        }
      />

      {/* Header badges & CERT-In SLA */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${severityColors[incident.severity] ?? ""}`}
        >
          {incident.severity}
        </span>
        <StatusBadge status={incident.status} />
        <CertInSlaTimer
          detectedAt={incident.detectedAt}
          reportedAt={incident.reportedCertInAt}
        />
      </div>

      {/* Status Timeline */}
      <div className="mb-6 rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
        <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
          Investigation Timeline
        </h3>
        <StatusTimeline currentStatus={incident.status} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Incident Details */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Incident Details
          </h3>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Source Type</dt>
              <dd className="text-sm font-medium text-foreground">{incident.sourceType}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Estimated Affected</dt>
              <dd className="text-sm font-medium text-foreground">
                {incident.estimatedAffectedCount.toLocaleString()} data principals
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Assigned To</dt>
              <dd className="text-sm text-foreground">
                {incident.assignedTo ?? <span className="text-foreground/30">Unassigned</span>}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">CERT-In Reported</dt>
              <dd className="text-sm text-foreground">
                {incident.reportedCertInAt
                  ? formatDateTime(incident.reportedCertInAt)
                  : "Not yet"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">DPB Reported</dt>
              <dd className="text-sm text-foreground">
                {incident.reportedDpbAt
                  ? formatDateTime(incident.reportedDpbAt)
                  : "Not yet"}
              </dd>
            </div>
          </dl>
        </div>

        {/* Status Update */}
        {availableTransitions.length > 0 && (
          <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
              Update Status
            </h3>
            <div className="space-y-3">
              <select
                className="h-9 w-full rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                value={newStatus}
                onChange={(e) =>
                  setNewStatus(e.target.value as BreachStatus | "")
                }
              >
                <option value="">Select new status...</option>
                {availableTransitions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <textarea
                className="w-full rounded-md border border-black/[0.08] p-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                rows={3}
                placeholder="Notes (root cause, remediation, lessons learned)..."
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
              />
              <Button
                className="bg-primary hover:bg-primary/85"
                disabled={!newStatus || !statusNotes.trim() || updating}
                onClick={handleStatusUpdate}
              >
                {updating ? "Updating..." : "Update Status"}
              </Button>
            </div>
          </div>
        )}

        {/* Description */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Description
          </h3>
          <p className="whitespace-pre-wrap text-sm text-foreground">{incident.description}</p>
        </div>
      </div>

      {/* Reports Section */}
      <div className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Reports</h2>

        {/* Generate Buttons */}
        <div className="mb-4 flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={generatingCertIn}
            onClick={handleGenerateCertIn}
          >
            {generatingCertIn ? "Generating..." : "Generate CERT-In Report"}
          </Button>
          <Button
            variant="outline"
            disabled={generatingDpb}
            onClick={handleGenerateDpb}
          >
            {generatingDpb ? "Generating..." : "Generate DPB Report"}
          </Button>
        </div>

        {/* Reports List */}
        {reportsLoading ? (
          <LoadingSpinner size="sm" />
        ) : reports && reports.length > 0 ? (
          <div className="space-y-3">
            {reports.map((report) => (
              <div
                key={report.id}
                className="flex items-center justify-between rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="rounded bg-secondary px-2 py-1 text-xs font-medium text-foreground">
                    {report.reportType}
                  </span>
                  <StatusBadge status={report.status} />
                  {report.submittedAt && (
                    <span className="text-xs text-foreground/50">
                      Submitted: {formatDateTime(report.submittedAt)}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  {report.status === "DRAFT" && (
                    <Button
                      size="sm"
                      className="bg-primary hover:bg-primary/85"
                      disabled={submittingReport}
                      onClick={() => handleSubmitReport(report.id)}
                    >
                      {submittingReport ? "Submitting..." : "Submit"}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-foreground/30">No reports generated yet.</p>
        )}
      </div>
    </div>
  );
}
