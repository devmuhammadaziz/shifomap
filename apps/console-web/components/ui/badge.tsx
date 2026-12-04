import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-[color:var(--line)] bg-white text-[color:var(--ink)]",
        secondary: "border-[color:var(--line)] bg-[color:var(--canvas)] text-[color:var(--ink-2)]",
        destructive: "border-[color:color-mix(in_srgb,var(--err)_30%,white)] bg-[#FEF2F2] text-[color:var(--err)]",
        outline: "border-[color:var(--ink)] text-[color:var(--ink)]",
        ok: "border-[color:color-mix(in_srgb,var(--ok)_30%,white)] bg-[#ECFDF5] text-[color:var(--ok)]",
        blue: "border-[color:color-mix(in_srgb,var(--blue)_30%,white)] bg-[#EFF6FF] text-[color:var(--blue)]",
        amber: "border-[color:color-mix(in_srgb,var(--amber)_35%,white)] bg-[#FFF7ED] text-[#C2410C]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
