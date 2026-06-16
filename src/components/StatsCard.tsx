import { cn } from "@/lib/utils";

interface StatsCardProps {
  readonly icon: React.ReactNode;
  readonly label: string;
  readonly value: string | number;
  readonly trend?: {
    readonly direction: "up" | "down";
    readonly percentage: number;
  };
  readonly className?: string;
  readonly onClick?: () => void;
}

export function StatsCard({ icon, label, value, trend, className, onClick }: StatsCardProps) {
  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "rounded-xl border border-black/[0.06] card-gradient p-4 text-left shadow-sm transition-all duration-200",
        onClick && "cursor-pointer hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-foreground/60">
          {icon}
        </div>
        {trend && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
              trend.direction === "up"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-600",
            )}
          >
            {trend.direction === "up" ? "\u2191" : "\u2193"} {trend.percentage}%
          </span>
        )}
      </div>
      <div className="mt-3">
        <p className="text-[24px] font-semibold leading-8 text-foreground">
          {value}
        </p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{label}</p>
      </div>
    </Wrapper>
  );
}
