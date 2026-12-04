"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  UserCog,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ACCOUNT_NAV_ITEMS = [
  {
    href: "/account",
    label: "Overview",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/account/orders",
    label: "Orders",
    icon: Package,
    exact: false,
  },
  {
    href: "/account/addresses",
    label: "Addresses",
    icon: MapPin,
    exact: false,
  },
  {
    href: "/account/wishlist",
    label: "Wishlist",
    icon: Heart,
    exact: false,
  },
  {
    href: "/account/stories",
    label: "My Stories",
    icon: Sparkles,
    exact: false,
  },
  {
    href: "/account/profile/edit",
    label: "Profile",
    icon: UserCog,
    exact: false,
  },
  {
    href: "/account/security",
    label: "Security & MFA",
    icon: ShieldCheck,
    exact: false,
  },
] as const;

function isNavItemActive(pathname: string, href: string, exact: boolean): boolean {
  if (exact) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AccountNav() {
  const pathname = usePathname() ?? "/account";

  return (
    <nav aria-label="Account navigation" className="print:hidden">
      {/* Mobile & Tablet Horizontal Strip */}
      <div className="lg:hidden -mx-4 px-4 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {ACCOUNT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]",
                  active
                    ? "bg-[#FAFAFA] text-[#09090B] font-semibold"
                    : "border border-zinc-800 bg-[#09090B] text-zinc-300 hover:border-zinc-700 hover:text-white"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <form action="/api/auth/logout" method="POST" className="shrink-0">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-800 bg-[#09090B] px-3.5 py-2 text-xs font-medium text-zinc-400 hover:border-red-900/70 hover:text-red-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </div>

      {/* Desktop Sticky Sidebar */}
      <div className="hidden lg:flex lg:flex-col lg:sticky lg:top-24 rounded-2xl border border-zinc-800/90 bg-[#09090B] p-3 space-y-1">
        <p className="px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
          Account Menu
        </p>

        {ACCOUNT_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]",
                active
                  ? "bg-[#121214] text-white font-semibold border border-zinc-700/80 shadow-sm"
                  : "text-zinc-400 hover:bg-[#121214]/60 hover:text-zinc-100 border border-transparent"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-[#F59E0B]" : "text-zinc-500"
                )}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div className="pt-3 mt-2 border-t border-zinc-800/80">
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm text-zinc-400 hover:bg-red-950/30 hover:text-red-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
