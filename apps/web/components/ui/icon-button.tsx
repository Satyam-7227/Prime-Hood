import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const iconButtonVariants = cva(
  "inline-flex items-center justify-center rounded transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white disabled:pointer-events-none disabled:opacity-40 select-none cursor-pointer",
  {
    variants: {
      variant: {
        ghost: "text-ph-muted hover:text-white hover:bg-white/5 active:scale-95",
        outline:
          "border border-ph-border text-ph-muted hover:border-zinc-500 hover:text-white hover:bg-white/5 active:scale-95",
        secondary:
          "bg-ph-surface text-ph-text border border-ph-border hover:bg-ph-graphite hover:border-zinc-600 active:scale-95",
        primary:
          "bg-white text-black hover:bg-ph-bone active:scale-95",
      },
      size: {
        sm: "h-8 w-8 text-sm",
        md: "h-10 w-10 text-base",
        lg: "h-12 w-12 text-lg",
      },
    },
    defaultVariants: {
      variant: "ghost",
      size: "md",
    },
  }
);

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof iconButtonVariants> {
  "aria-label": string; // Enforce accessible name for icon-only button
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, variant, size, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(iconButtonVariants({ variant, size, className }))}
        {...props}
      >
        {children}
      </button>
    );
  }
);

IconButton.displayName = "IconButton";
