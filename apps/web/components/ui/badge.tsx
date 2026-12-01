import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center justify-center rounded font-medium transition-colors select-none",
  {
    variants: {
      variant: {
        default:
          "bg-ph-surface text-ph-text border border-ph-border",
        limited:
          "bg-ph-amber text-black font-semibold border border-ph-amber shadow-[0_0_12px_rgba(245,158,11,0.2)]",
        outline:
          "border border-ph-border text-ph-muted bg-transparent",
        success:
          "bg-ph-success/15 text-ph-success border border-ph-success/30",
        error:
          "bg-ph-error/15 text-ph-error border border-ph-error/30",
        oos:
          "bg-ph-graphite text-ph-subtle border border-ph-border",
      },
      size: {
        sm: "px-2 py-0.5 text-[10px] tracking-wider uppercase font-medium",
        md: "px-2.5 py-1 text-xs tracking-wider uppercase font-medium",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "sm",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <span
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  );
}
