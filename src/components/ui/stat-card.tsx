import * as React from "react";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "./animated-number";
import { ArrowUp, ArrowDown } from "lucide-react";

/* ─── Color map for icon backgrounds ─── */
const iconColorMap: Record<string, { bg: string; text: string }> = {
  emerald:  { bg: "bg-emerald-100", text: "text-emerald-600" },
  green:    { bg: "bg-green-100",   text: "text-green-600" },
  blue:     { bg: "bg-blue-100",    text: "text-blue-600" },
  indigo:   { bg: "bg-indigo-100",  text: "text-indigo-600" },
  red:      { bg: "bg-red-100",     text: "text-red-600" },
  amber:    { bg: "bg-amber-100",   text: "text-amber-600" },
  yellow:   { bg: "bg-yellow-100",  text: "text-yellow-600" },
  violet:   { bg: "bg-violet-100",  text: "text-violet-600" },
  teal:     { bg: "bg-teal-100",    text: "text-teal-600" },
  slate:    { bg: "bg-slate-100",   text: "text-slate-600" },
  zinc:     { bg: "bg-zinc-100",    text: "text-zinc-600" },
  rose:     { bg: "bg-rose-100",    text: "text-rose-600" },
  gray:     { bg: "bg-gray-100",    text: "text-gray-600" },
  orange:   { bg: "bg-orange-100",  text: "text-orange-600" },
};

export interface StatCardProps {
  /** Icon rendered inside a soft colored circle */
  readonly icon: React.ReactNode;
  /** Primary value — number auto-animates, string renders directly */
  readonly value: string | number;
  /** Title above the value */
  readonly label: string;
  /** Optional footer text beneath the value row */
  readonly description?: string;
  /** Trend badge (up/down arrow with percentage) */
  readonly trend?: {
    readonly direction: "up" | "down";
    readonly percentage: number;
  };
  /** Color theme for the icon background (e.g. "emerald", "blue", "red") */
  readonly iconColor?: string;
  /** Click handler — makes the card interactive */
  readonly onClick?: () => void;
  /** Extra classNames on the outer wrapper */
  readonly className?: string;

  /* ── Legacy gradient props (mapped to iconColor automatically) ── */
  /** @deprecated Use iconColor instead */
  readonly gradientFrom?: string;
  /** @deprecated Use iconColor instead */
  readonly gradientTo?: string;
}

/**
 * Extracts a color name from a Tailwind gradient class like "from-emerald-600".
 */
function extractColorFromGradient(gradient?: string): string | undefined {
  if (!gradient) return undefined;
  const match = gradient.match(/from-(\w+)-/);
  return match?.[1];
}

export function StatCard({
  icon,
  value,
  label,
  description,
  trend,
  iconColor,
  gradientFrom,
  onClick,
  className,
}: StatCardProps) {
  // Resolve iconColor: explicit prop > extracted from legacy gradient > default
  const resolvedColor =
    iconColor ?? extractColorFromGradient(gradientFrom) ?? "slate";
  const colors = iconColorMap[resolvedColor] ?? iconColorMap.slate;

  const Comp = onClick ? "button" : "div";

  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "flex flex-col rounded-xl border border-black/[0.06] bg-white p-4 text-left shadow-sm transition-all duration-200",
        onClick && "cursor-pointer hover:shadow-md hover:border-black/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]",
        className,
      )}
    >
      {/* Top row — Icon + Label */}
      <div className="flex items-center gap-2.5 mb-3">
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            colors.bg,
          )}
        >
          {React.isValidElement(icon)
            ? React.cloneElement(icon as React.ReactElement<{ className?: string }>, {
                className: cn("h-4 w-4", colors.text),
              })
            : icon}
        </div>
        <span className="text-[13px] font-medium text-muted-foreground truncate">
          {label}
        </span>
      </div>

      {/* Value row — Big number + trend badge */}
      <div className="flex items-end gap-2">
        <span className="text-2xl font-bold tracking-tight text-foreground leading-none">
          {typeof value === "number" ? (
            <AnimatedNumber value={value} />
          ) : (
            value
          )}
        </span>

        {trend && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none mb-0.5",
              trend.direction === "up"
                ? "bg-green-50 text-green-600"
                : "bg-red-50 text-red-500",
            )}
          >
            {trend.direction === "up" ? (
              <ArrowUp className="h-3 w-3" />
            ) : (
              <ArrowDown className="h-3 w-3" />
            )}
            {trend.percentage}%
          </span>
        )}
      </div>

      {/* Footer description */}
      {description && (
        <p className="mt-2 text-[11px] text-muted-foreground truncate">
          {description}
        </p>
      )}
    </Comp>
  );
}
