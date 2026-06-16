import * as React from "react";
import { motion } from "framer-motion";
import { type LucideIcon } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/* ─── Status badge variants ─── */
const statusBadgeVariants = cva("capitalize", {
  variants: {
    status: {
      active: "bg-green-100 text-green-800",
      published: "bg-blue-100 text-blue-800",
      draft: "bg-zinc-100 text-zinc-600",
      archived: "bg-zinc-100 text-zinc-500",
      approved: "bg-emerald-100 text-emerald-700",
      pending: "bg-amber-100 text-amber-700",
      inactive: "bg-red-100 text-red-700",
    },
  },
  defaultVariants: {
    status: "active",
  },
});

/* ─── Action button type ─── */
export interface RecordAction {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly onClick: () => void;
  readonly variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  readonly disabled?: boolean;
  readonly className?: string;
}

/* ─── Metadata item type ─── */
export interface MetadataItem {
  readonly label: string;
  readonly value: React.ReactNode;
}

/* ─── Main component props ─── */
export interface RecordDetailsCardProps extends VariantProps<typeof statusBadgeVariants> {
  /** Main title of the record */
  readonly title: string;
  /** Optional subtitle or secondary title */
  readonly subtitle?: string;
  /** Code badge displayed next to title */
  readonly code?: string;
  /** Status badge text */
  readonly status: "active" | "published" | "draft" | "archived" | "approved" | "pending" | "inactive";
  /** Status display label (defaults to status value) */
  readonly statusLabel?: string;
  /** Record identifier shown next to status */
  readonly recordId?: string;
  /** Key-value metadata items shown in the detail section */
  readonly metadata?: readonly MetadataItem[];
  /** Action buttons in the bottom toolbar */
  readonly actions: readonly RecordAction[];
  /** Extra className */
  readonly className?: string;
  /** Click handler for the card body (not toolbar) */
  readonly onClick?: () => void;
}

const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } },
};

const RecordDetailsCard = React.forwardRef<HTMLDivElement, RecordDetailsCardProps>(
  (
    {
      className,
      title,
      subtitle,
      code,
      status,
      statusLabel,
      recordId,
      metadata,
      actions,
      onClick,
      ...props
    },
    ref,
  ) => {
    return (
      <motion.div
        ref={ref}
        className={cn(
          "w-full rounded-xl border border-black/[0.06] bg-white text-foreground shadow-sm overflow-hidden transition-shadow hover:shadow-md",
          className,
        )}
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        {...props}
      >
        {/* Main content section */}
        <div
          className={cn("p-5 space-y-3", onClick && "cursor-pointer")}
          onClick={onClick}
        >
          {/* Header — title, code, status */}
          <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-3">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-base font-semibold tracking-tight text-foreground truncate">
                  {title}
                </h3>
                {code && (
                  <code className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                    {code}
                  </code>
                )}
              </div>
              {subtitle && (
                <p className="text-[13px] text-muted-foreground line-clamp-2">
                  {subtitle}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge className={cn(statusBadgeVariants({ status }))}>
                {statusLabel ?? status}
              </Badge>
              {recordId && (
                <span className="text-[11px] text-muted-foreground font-mono">
                  {recordId}
                </span>
              )}
            </div>
          </div>

          {/* Metadata section */}
          {metadata && metadata.length > 0 && (
            <div className="border-t border-black/[0.06] pt-3">
              <div className="flex flex-wrap gap-x-6 gap-y-1.5">
                {metadata.map((item) => (
                  <div key={item.label} className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground">{item.label}:</span>
                    <span className="text-[12px] font-medium text-foreground">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions toolbar */}
        {actions.length > 0 && (
          <div className="bg-zinc-50/60 px-5 py-2.5 border-t border-black/[0.06]">
            <div className="flex items-center justify-start gap-1.5 overflow-x-auto">
              {actions.map((action, index) => (
                <Button
                  key={index}
                  variant={action.variant ?? "ghost"}
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    action.onClick();
                  }}
                  disabled={action.disabled}
                  className={cn("shrink-0 h-8 text-xs gap-1.5", action.className)}
                >
                  <action.icon className="h-3.5 w-3.5" />
                  {action.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    );
  },
);

RecordDetailsCard.displayName = "RecordDetailsCard";

export { RecordDetailsCard, statusBadgeVariants };
