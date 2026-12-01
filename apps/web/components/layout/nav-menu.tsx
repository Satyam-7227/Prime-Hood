"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_CONFIG } from "@/lib/config/site";
import { cn } from "@/lib/utils";

export function NavMenu() {
  const pathname = usePathname();

  const activeIndex = SITE_CONFIG.navLinks.findLastIndex((item) =>
    item.href === "/"
      ? pathname === "/"
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6 xl:gap-8">
      {SITE_CONFIG.navLinks.map((item, idx) => {
        const isActive = idx === activeIndex;

        return (
          <Link
            key={item.label}
            href={item.href}
            className={cn(
              "text-xs font-medium uppercase tracking-[0.1em] transition-colors duration-200 py-1 relative whitespace-nowrap",
              isActive
                ? "text-white font-semibold"
                : "text-ph-muted hover:text-white"
            )}
          >
            {item.label}
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-0.5 h-px bg-white"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
