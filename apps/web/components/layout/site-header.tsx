import Link from "next/link";
import { Search, Heart, User, ShoppingBag } from "lucide-react";
import { NavMenu } from "@/components/layout/nav-menu";
import { MobileNav } from "@/components/layout/mobile-nav";
import { BrandWordmark } from "@/components/ui/brand-wordmark";
import { iconButtonVariants } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-ph-border">
      {/* Separate backdrop layer prevents backdrop-filter from trapping fixed mobile drawer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-ph-black/90 backdrop-blur-md"
      />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70 focus:px-4 focus:py-2 focus:bg-white focus:text-black focus:text-xs focus:font-semibold focus:uppercase focus:tracking-wider focus:rounded"
      >
        Skip to main content
      </a>

      <div className="container-ph grid grid-cols-[1fr_auto_1fr] items-center gap-3 h-16">
        {/* Left: Desktop nav / Mobile menu button */}
        <div className="flex items-center justify-start">
          <MobileNav />
          <NavMenu />
        </div>

        {/* Center: Brand Wordmark */}
        <div className="justify-self-center">
          <Link
            href="/"
            aria-label="PRIME.HOOD Home"
            className="inline-flex items-center hover:opacity-90 transition-opacity"
          >
            <BrandWordmark size="md" />
          </Link>
        </div>

        {/* Right: Utility Icon Links */}
        <div className="justify-self-end flex items-center gap-0.5 sm:gap-1">
          <Link
            href="/search"
            aria-label="Search"
            className={iconButtonVariants({ variant: "ghost", size: "md" })}
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>

          <Link
            href="/account/wishlist"
            aria-label="Wishlist"
            className={cn(
              iconButtonVariants({ variant: "ghost", size: "md" }),
              "hidden lg:inline-flex"
            )}
          >
            <Heart className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>

          <Link
            href="/account"
            aria-label="Account"
            className={cn(
              iconButtonVariants({ variant: "ghost", size: "md" }),
              "hidden lg:inline-flex"
            )}
          >
            <User className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>

          <Link
            href="/cart"
            aria-label="Shopping Bag"
            className={iconButtonVariants({ variant: "ghost", size: "md" })}
          >
            <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
