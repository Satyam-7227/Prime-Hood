"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Search, Heart, User, ShoppingBag, MessageSquare } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { BrandWordmark } from "@/components/ui/brand-wordmark";
import { SITE_CONFIG } from "@/lib/config/site";
import { cn } from "@/lib/utils";

const SECONDARY_LINKS = [
  { label: "Search Catalogue", href: "/search", icon: Search },
  { label: "Wishlist", href: "/account/wishlist", icon: Heart },
  { label: "My Account", href: "/account", icon: User },
  { label: "Shopping Bag", href: "/cart", icon: ShoppingBag },
  { label: "Contact Support", href: "/contact", icon: MessageSquare },
] as const;

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  // Manage focus, Escape key, Tab trap, and body scroll lock when drawer opens
  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        triggerRef.current?.focus();
      }
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Move initial focus inside drawer after visibility/paint updates across desktop & mobile Chromium
    closeButtonRef.current?.focus();
    const rafId = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });
    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 60);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusableElements = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusableElements.length === 0) return;

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];

      if (event.shiftKey) {
        if (document.activeElement === first || !drawerRef.current.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !drawerRef.current.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <IconButton
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="md"
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
        onClick={() => setOpen(true)}
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </IconButton>

      {/* Backdrop overlay */}
      <div
        aria-hidden={!open}
        onClick={() => setOpen(false)}
        className={cn(
          "fixed inset-0 z-50 bg-black/75 backdrop-blur-xs transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
      />

      {/* Slide-in Drawer */}
      <div
        ref={drawerRef}
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        aria-hidden={!open}
        className={cn(
          "fixed inset-y-0 left-0 z-60 w-[min(20rem,86vw)] bg-ph-graphite border-r border-ph-border flex flex-col transition-transform duration-300 ease-out",
          open ? "translate-x-0 visible pointer-events-auto" : "-translate-x-full invisible pointer-events-none"
        )}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between h-16 px-5 border-b border-ph-border">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="inline-flex items-center"
          >
            <BrandWordmark size="sm" />
          </Link>
          <IconButton
            ref={closeButtonRef}
            type="button"
            variant="ghost"
            size="md"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </IconButton>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
          <nav aria-label="Mobile primary navigation" className="space-y-1">
            {SITE_CONFIG.navLinks.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block py-3.5 text-sm font-medium uppercase tracking-[0.1em] border-b border-ph-border/60 transition-colors",
                    isActive
                      ? "text-white font-semibold"
                      : "text-ph-muted hover:text-white"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="pt-2 space-y-1">
            <p className="text-[10px] uppercase tracking-[0.2em] text-ph-subtle pb-2">
              Account &amp; Store
            </p>
            {SECONDARY_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 py-3 text-sm text-ph-muted hover:text-white transition-colors"
                >
                  <Icon className="h-4 w-4 text-ph-subtle" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="px-5 py-4 border-t border-ph-border text-xs text-ph-subtle">
          <p>{SITE_CONFIG.tagline}</p>
        </div>
      </div>
    </div>
  );
}
