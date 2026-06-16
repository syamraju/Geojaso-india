import { useState, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { useApi, useMutation } from "@/hooks/useApi";
import { rightsApi } from "@/api/rights-api";
import type { RightsRequest, RightsRequestAction, RightsRequestStatus } from "@/types/rights";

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

const typeColors: Record<string, string> = {
  ACCESS: "bg-blue-100 text-blue-800 border-blue-200",
  CORRECTION: "bg-amber-100 text-amber-800 border-amber-200",
  ERASURE: "bg-red-100 text-red-800 border-red-200",
  NOMINATION: "bg-purple-100 text-purple-800 border-purple-200",
  PORTABILITY: "bg-teal-100 text-teal-800 border-teal-200",
};

const STATUS_TRANSITIONS: Record<string, readonly RightsRequestStatus[]> = {
  SUBMITTED: ["ACKNOWLEDGED", "REJECTED"],
  ACKNOWLEDGED: ["IN_PROGRESS", "REJECTED"],
  IN_PROGRESS: ["COMPLETED", "ESCALATED"],
  ESCALATED: ["IN_PROGRESS", "COMPLETED"],
};

function SlaCountdown({ deadline, status }: { readonly deadline: string; readonly status: string }) {
  const { label, colorClass } = useMemo(() => {
    if (status === "COMPLETED" || status === "REJECTED") {
      return { label: "Closed", colorClass: "text-foreground/30 bg-black/[0.02] border-black/[0.06]" };
    }

    const now = new Date();
    const target = new Date(deadline);
    const diffMs = target.getTime() - now.getTime();

    if (diffMs <= 0) {
      return { label: "OVERDUE", colorClass: "text-red-700 bg-red-50 border-red-300 font-bold" };
    }

    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;

    const timeLabel = days > 0 ? `${days}d ${hours}h remaining` : `${hours}h remaining`;

    if (totalHours <= 24) {
      return { label: timeLabel, colorClass: "text-red-700 bg-red-50 border-red-300" };
    }
    if (totalHours <= 72) {
      return { label: timeLabel, colorClass: "text-amber-700 bg-amber-50 border-amber-300" };
    }
    return { label: timeLabel, colorClass: "text-green-700 bg-emerald-50 border-green-300" };
  }, [deadline, status]);

  return (
    <div className={`inline-flex items-center rounded-lg border px-4 py-2 text-sm ${colorClass}`}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 h-4 w-4">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
      </svg>
      SLA: {label}
    </div>
  );
}

export function RightsDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [newStatus, setNewStatus] = useState<RightsRequestStatus | "">("");
  const [statusNotes, setStatusNotes] = useState("");
  const [assigneeId, setAssigneeId] = useState("");

  const { data: request, loading, error, refetch } = useApi<RightsRequest>(
    () => rightsApi.getRightsRequest(id!),
    [id],
  );

  const { data: actions, loading: actionsLoading } = useApi<readonly RightsRequestAction[]>(
    () => rightsApi.getRequestActions(id!),
    [id],
  );

  const { mutate: doUpdateStatus, loading: updating } = useMutation(
    (params: { status: string; notes: string }) =>
      rightsApi.updateRightsStatus(id!, params.status, params.notes),
  );

  const { mutate: doAssign, loading: assigning } = useMutation(
    (assignee: string) => rightsApi.assignRightsRequest(id!, assignee),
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

  const handleAssign = useCallback(async () => {
    if (!assigneeId.trim()) return;
    const result = await doAssign(assigneeId);
    if (result.success) {
      setAssigneeId("");
      refetch();
    }
  }, [assigneeId, doAssign, refetch]);

  const availableTransitions = request
    ? STATUS_TRANSITIONS[request.status] ?? []
    : [];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading rights request..." />
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-red-700">{error ?? "Rights request not found."}</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/rights")}>
          Back to List
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`Request: ${request.referenceId}`}
        description={`Type: ${request.type} | Created: ${formatDateTime(request.createdAt)}`}
        actions={
          <Button variant="outline" onClick={() => navigate("/rights")}>
            Back
          </Button>
        }
      />

      {/* Header badges & SLA */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${typeColors[request.type] ?? ""}`}
        >
          {request.type}
        </span>
        <StatusBadge status={request.status} />
        <SlaCountdown deadline={request.slaDeadline} status={request.status} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* DP Information */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Data Principal
          </h3>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Name</dt>
              <dd className="text-sm font-medium text-foreground">{request.dpName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">DP ID</dt>
              <dd className="font-mono text-xs text-foreground">{request.dpId}</dd>
            </div>
          </dl>
        </div>

        {/* Request Details */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Request Details
          </h3>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Assigned To</dt>
              <dd className="text-sm text-foreground">
                {request.assignedTo ?? <span className="text-foreground/30">Unassigned</span>}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">SLA Deadline</dt>
              <dd className="text-sm text-foreground">{formatDateTime(request.slaDeadline)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Last Updated</dt>
              <dd className="text-sm text-foreground">{formatDateTime(request.updatedAt)}</dd>
            </div>
          </dl>
        </div>

        {/* Description */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Description
          </h3>
          <p className="whitespace-pre-wrap text-sm text-foreground">{request.description}</p>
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
                  setNewStatus(e.target.value as RightsRequestStatus | "")
                }
              >
                <option value="">Select new status...</option>
                {availableTransitions.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <textarea
                className="w-full rounded-md border border-black/[0.08] p-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                rows={3}
                placeholder="Notes for this status change..."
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

        {/* Assign */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Assign Request
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Assignee user ID..."
              className="h-9 flex-1 rounded-md border border-black/[0.08] px-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
            />
            <Button
              className="bg-primary hover:bg-primary/85"
              disabled={!assigneeId.trim() || assigning}
              onClick={handleAssign}
            >
              {assigning ? "Assigning..." : "Assign"}
            </Button>
          </div>
        </div>
      </div>

      {/* Action Timeline */}
      <div className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Action Timeline</h2>
        {actionsLoading ? (
          <LoadingSpinner size="sm" />
        ) : actions && actions.length > 0 ? (
          <div className="space-y-3">
            {actions.map((action) => (
              <div
                key={action.id}
                className="flex items-start gap-4 rounded-lg border border-black/[0.06] bg-white p-4 shadow-sm"
              >
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 6v6l4 2" />
                  </svg>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{action.action}</span>
                    <span className="text-xs text-foreground/30">
                      {formatDateTime(action.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-foreground/50">
                    By: {action.actorName}
                    {action.notes && <> &mdash; {action.notes}</>}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-foreground/30">No actions recorded yet.</p>
        )}
      </div>
    </div>
  );
}
