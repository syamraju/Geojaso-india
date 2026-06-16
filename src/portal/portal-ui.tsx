import type { ReactNode } from "react";

export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

const STATUS_TONES: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  WITHDRAWN: "bg-zinc-100 text-zinc-500 border-zinc-200",
  REVOKED: "bg-zinc-100 text-zinc-500 border-zinc-200",
  EXPIRED: "bg-amber-50 text-amber-700 border-amber-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  SUBMITTED: "bg-blue-50 text-blue-700 border-blue-200",
  ACKNOWLEDGED: "bg-blue-50 text-blue-700 border-blue-200",
  IN_PROGRESS: "bg-blue-50 text-blue-700 border-blue-200",
  ESCALATED: "bg-red-50 text-red-700 border-red-200",
  OPEN: "bg-amber-50 text-amber-700 border-amber-200",
  RESOLVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CLOSED: "bg-zinc-100 text-zinc-500 border-zinc-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
};

export function StatusBadge({ status }: { readonly status: string }) {
  const tone = STATUS_TONES[status] ?? "bg-zinc-100 text-zinc-600 border-zinc-200";
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${tone}`}>{status.replace(/_/g, " ")}</span>;
}

export function Card({ children, className }: { readonly children: ReactNode; readonly className?: string }) {
  return <div className={`rounded-xl border border-zinc-200 bg-white shadow-sm ${className ?? ""}`}>{children}</div>;
}

export function PortalPageHeader({ title, description, action }: { readonly title: string; readonly description?: string; readonly action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-[19px] font-bold text-zinc-900">{title}</h1>
        {description && <p className="mt-0.5 text-[13px] text-zinc-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ message }: { readonly message: string }) {
  return <Card className="p-10 text-center text-[13px] text-zinc-400">{message}</Card>;
}

export function Loading() {
  return <div className="p-10 text-center text-[13px] text-zinc-400">Loading…</div>;
}

/** Trigger a client-side JSON download (used for consent receipts). */
export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
