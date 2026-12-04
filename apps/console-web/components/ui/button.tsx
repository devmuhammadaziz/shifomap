import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--blue)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "rounded-full bg-[color:var(--blue)] text-white shadow-press hover:brightness-105 active:translate-y-0.5 active:shadow-none",
        destructive:
          "rounded-full bg-[color:var(--err)] text-white hover:brightness-105",
        outline:
          "rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent text-[color:var(--ink)] hover:bg-[color:var(--canvas)]",
        secondary:
          "rounded-full border border-[color:var(--line)] bg-white text-[color:var(--ink)] hover:bg-[color:var(--canvas)]",
        ghost: "rounded-full text-[color:var(--ink-2)] hover:bg-[color:var(--canvas)] hover:text-[color:var(--ink)]",
        link: "rounded-none text-[color:var(--blue)] underline-offset-4 hover:underline",
        icon: "rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent text-[color:var(--ink)] hover:bg-[color:var(--blue)] hover:text-white active:scale-95",
      },
      size: {
        default: "h-11 min-h-11 px-5",
        sm: "h-9 min-h-9 px-4 text-[13px]",
        lg: "h-[52px] min-h-[52px] px-8",
        icon: "h-10 w-10 min-h-10 min-w-10 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
