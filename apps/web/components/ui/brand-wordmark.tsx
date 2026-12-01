import { cn } from "@/lib/utils";

interface BrandWordmarkProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function BrandWordmark({ className, size = "md" }: BrandWordmarkProps) {
  const sizeClasses = {
    sm: "text-base tracking-[0.14em]",
    md: "text-base sm:text-lg tracking-[0.14em]",
    lg: "text-lg sm:text-xl tracking-[0.14em]",
  }[size];

  return (
    <span
      className={cn(
        "font-sans font-semibold uppercase whitespace-nowrap inline-flex items-baseline",
        sizeClasses,
        className
      )}
    >
      <span className="text-white">PRIME</span>
      <span className="font-serif italic font-normal text-ph-amber mx-[0.04em]">
        .
      </span>
      <span className="font-normal text-ph-muted">HOOD</span>
    </span>
  );
}
