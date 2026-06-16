import { cn } from "@/lib/utils";

type _BadgeVariant =
  | "active"
  | "withdrawn"
  | "expired"
  | "pending"
  | "draft"
  | "approved"
  | "published"
  | "archived"
  | "revoked"
  | "submitted"
  | "acknowledged"
  | "inprogress"
  | "completed"
  | "rejected"
  | "escalated"
  | "detected"
  | "investigating"
  | "contained"
  | "resolved"
  | "closed";

/* Warm badge tones — KurlBot-inspired */
const variantConfig: Record<string, { bg: string; text: string }> = {
  /* success */
  active:        { bg: "bg-emerald-50", text: "text-emerald-700" },
  approved:      { bg: "bg-emerald-50", text: "text-emerald-700" },
  published:     { bg: "bg-emerald-50", text: "text-emerald-700" },
  completed:     { bg: "bg-emerald-50", text: "text-emerald-700" },
  resolved:      { bg: "bg-emerald-50", text: "text-emerald-700" },
  contained:     { bg: "bg-emerald-50", text: "text-emerald-700" },
  closed:        { bg: "bg-secondary", text: "text-foreground/50" },
  /* warning / attention */
  pending:       { bg: "bg-amber-50", text: "text-amber-700" },
  submitted:     { bg: "bg-amber-50", text: "text-amber-700" },
  acknowledged:  { bg: "bg-blue-50", text: "text-blue-700" },
  inprogress:    { bg: "bg-blue-50", text: "text-blue-700" },
  investigating: { bg: "bg-blue-50", text: "text-blue-700" },
  detected:      { bg: "bg-amber-50", text: "text-amber-700" },
  /* critical */
  withdrawn:     { bg: "bg-red-50", text: "text-red-600" },
  revoked:       { bg: "bg-red-50", text: "text-red-600" },
  rejected:      { bg: "bg-red-50", text: "text-red-600" },
  escalated:     { bg: "bg-red-50", text: "text-red-600" },
  /* neutral */
  expired:       { bg: "bg-secondary", text: "text-foreground/50" },
  draft:         { bg: "bg-secondary", text: "text-foreground/50" },
  archived:      { bg: "bg-secondary", text: "text-foreground/50" },
};

function resolveVariant(status: string): string {
  const normalized = status.toLowerCase().replace(/_/g, "");
  if (normalized in variantConfig) return normalized;
  if (normalized === "pendingapproval") return "pending";
  return "draft";
}

interface StatusBadgeProps {
  readonly status: string;
  readonly className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const variant = resolveVariant(status);
  const config = variantConfig[variant] ?? variantConfig.draft;
  const displayLabel = status.replace(/_/g, " ");

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-lg px-2 py-0.5 text-[12px] font-medium capitalize leading-4 transition-colors duration-200",
        config.bg,
        config.text,
        className,
      )}
    >
      {displayLabel.toLowerCase()}
    </span>
  );
}
