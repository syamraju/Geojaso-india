import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/lib/utils"

/* Warm badge — KurlBot-inspired soft tones */
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-lg border border-transparent px-2 py-0.5 text-[12px] font-medium leading-4 whitespace-nowrap transition-all duration-200 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-secondary text-foreground",
        secondary: "bg-secondary text-foreground/60",
        destructive: "bg-red-50 text-red-600",
        outline: "border-black/[0.08] text-foreground bg-white",
        ghost: "text-foreground/60 hover:bg-black/[0.04]",
        link: "text-primary underline-offset-4 hover:underline",
        success: "bg-emerald-50 text-emerald-700",
        info: "bg-blue-50 text-blue-700",
        warning: "bg-amber-50 text-amber-700",
        critical: "bg-red-50 text-red-600",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
