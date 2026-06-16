import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { useApi, useMutation } from "@/hooks/useApi";
import { grievanceApi } from "@/api/grievance-api";
import { cn } from "@/lib/utils";
import type { Grievance, GrievanceMessage, GrievanceStatus } from "@/types/grievance";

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

const priorityColors: Record<string, string> = {
  LOW: "bg-secondary text-foreground border-black/[0.06]",
  MEDIUM: "bg-blue-100 text-blue-800 border-blue-200",
  HIGH: "bg-amber-100 text-amber-800 border-amber-200",
  CRITICAL: "bg-red-100 text-red-800 border-red-200",
};

const STATUS_TRANSITIONS: Record<string, readonly GrievanceStatus[]> = {
  OPEN: ["ACKNOWLEDGED"],
  ACKNOWLEDGED: ["IN_PROGRESS", "ESCALATED"],
  IN_PROGRESS: ["RESOLVED", "ESCALATED"],
  ESCALATED: ["IN_PROGRESS", "RESOLVED"],
  RESOLVED: ["CLOSED"],
};

function SlaCountdown({ deadline, status }: { readonly deadline: string; readonly status: string }) {
  const { label, colorClass } = useMemo(() => {
    if (status === "RESOLVED" || status === "CLOSED") {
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

function MessageBubble({ message }: { readonly message: GrievanceMessage }) {
  const isBankSide = message.senderRole === "ADMIN" || message.senderRole === "OFFICER";

  return (
    <div className={cn("flex", isBankSide ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[70%] rounded-lg px-4 py-3",
          isBankSide
            ? "bg-primary text-white"
            : "border border-black/[0.06] bg-black/[0.02] text-foreground",
        )}
      >
        <div className="mb-1 flex items-center gap-2">
          <span className={cn("text-xs font-medium", isBankSide ? "text-green-200" : "text-foreground/50")}>
            {message.senderName}
          </span>
          <span className={cn("text-xs", isBankSide ? "text-green-300" : "text-foreground/30")}>
            {formatDateTime(message.createdAt)}
          </span>
        </div>
        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  );
}

export function GrievanceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [newStatus, setNewStatus] = useState<GrievanceStatus | "">("");
  const [statusNotes, setStatusNotes] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [messageText, setMessageText] = useState("");

  const { data: grievance, loading, error, refetch } = useApi<Grievance>(
    () => grievanceApi.getGrievance(id!),
    [id],
  );

  const { data: messages, loading: messagesLoading, refetch: refetchMessages } =
    useApi<readonly GrievanceMessage[]>(
      () => grievanceApi.getMessages(id!),
      [id],
    );

  const { mutate: doUpdateStatus, loading: updating } = useMutation(
    (params: { status: string; notes: string }) =>
      grievanceApi.updateGrievanceStatus(id!, params.status, params.notes),
  );

  const { mutate: doAssign, loading: assigning } = useMutation(
    (assignee: string) => grievanceApi.assignGrievance(id!, assignee),
  );

  const { mutate: doSendMessage, loading: sending } = useMutation(
    (content: string) => grievanceApi.sendMessage(id!, content),
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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

  const handleSendMessage = useCallback(async () => {
    if (!messageText.trim()) return;
    const result = await doSendMessage(messageText);
    if (result.success) {
      setMessageText("");
      refetchMessages();
    }
  }, [messageText, doSendMessage, refetchMessages]);

  const availableTransitions = grievance
    ? STATUS_TRANSITIONS[grievance.status] ?? []
    : [];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading grievance details..." />
      </div>
    );
  }

  if (error || !grievance) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-red-700">{error ?? "Grievance not found."}</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/grievances")}>
          Back to List
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`Grievance: ${grievance.ticketId}`}
        description={`Category: ${grievance.category} | Created: ${formatDateTime(grievance.createdAt)}`}
        actions={
          <Button variant="outline" onClick={() => navigate("/grievances")}>
            Back
          </Button>
        }
      />

      {/* Header badges & SLA */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${priorityColors[grievance.priority] ?? ""}`}
        >
          {grievance.priority}
        </span>
        <StatusBadge status={grievance.status} />
        <SlaCountdown deadline={grievance.slaDeadline} status={grievance.status} />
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
              <dd className="text-sm font-medium text-foreground">{grievance.dpName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">DP ID</dt>
              <dd className="font-mono text-xs text-foreground">{grievance.dpId}</dd>
            </div>
          </dl>
        </div>

        {/* Grievance Metadata */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Grievance Details
          </h3>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Assigned To</dt>
              <dd className="text-sm text-foreground">
                {grievance.assignedTo ?? <span className="text-foreground/30">Unassigned</span>}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">SLA Deadline</dt>
              <dd className="text-sm text-foreground">{formatDateTime(grievance.slaDeadline)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sm text-foreground/50">Last Updated</dt>
              <dd className="text-sm text-foreground">{formatDateTime(grievance.updatedAt)}</dd>
            </div>
          </dl>
        </div>

        {/* Description */}
        <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-foreground/50">
            Description
          </h3>
          <p className="whitespace-pre-wrap text-sm text-foreground">{grievance.description}</p>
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
                  setNewStatus(e.target.value as GrievanceStatus | "")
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
            Assign Grievance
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

      {/* Message Thread */}
      <div className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Messages</h2>
        <div className="rounded-lg border border-black/[0.06] bg-white shadow-sm">
          {/* Messages area */}
          <div className="max-h-96 overflow-y-auto p-4">
            {messagesLoading ? (
              <LoadingSpinner size="sm" />
            ) : messages && messages.length > 0 ? (
              <div className="space-y-3">
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}
                <div ref={messagesEndRef} />
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-foreground/30">
                No messages yet. Start the conversation below.
              </p>
            )}
          </div>

          {/* Message input */}
          {grievance.status !== "CLOSED" && (
            <div className="border-t border-black/[0.06] p-4">
              <div className="flex gap-2">
                <textarea
                  className="flex-1 rounded-md border border-black/[0.08] p-3 text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                  rows={2}
                  placeholder="Type a message..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                />
                <Button
                  className="self-end bg-primary hover:bg-primary/85"
                  disabled={!messageText.trim() || sending}
                  onClick={handleSendMessage}
                >
                  {sending ? "Sending..." : "Send"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
