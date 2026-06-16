import * as React from "react"
import { cn } from "@/lib/utils"

/* Warm input — KurlBot-inspired */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "h-9 w-full min-w-0 rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-foreground shadow-sm transition-all duration-200 outline-none placeholder:text-foreground/30",
        "focus:border-primary/40 focus:shadow-[0_0_0_3px_rgba(37,99,235,0.08)] focus:ring-0",
        "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60",
        className,
      )}
      {...props}
    />
  )
}

export { Input }
