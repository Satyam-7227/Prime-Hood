import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white disabled:pointer-events-none disabled:opacity-40 select-none cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-white text-black hover:bg-ph-bone active:scale-[0.99] font-semibold",
        secondary:
          "bg-ph-surface text-ph-text border border-ph-border hover:bg-ph-graphite hover:border-zinc-700 active:scale-[0.99]",
        outline:
          "border border-ph-border text-ph-text hover:border-white hover:bg-white/5 active:scale-[0.99]",
        ghost:
          "text-ph-muted hover:text-white hover:bg-white/5",
        destructive:
          "bg-ph-error/15 text-ph-error border border-ph-error/30 hover:bg-ph-error/25",
      },
      size: {
        sm: "h-8 px-3 text-xs tracking-[0.06em] uppercase",
        md: "h-11 px-5 text-sm tracking-[0.06em] uppercase",
        lg: "h-12 px-7 text-sm tracking-[0.06em] uppercase",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, isLoading, children, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <span className="inline-flex items-center gap-2">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden="true"
            />
            <span>{children}</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
