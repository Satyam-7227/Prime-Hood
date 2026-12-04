"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { formatINR } from "@/lib/utils";

export function BagDrawer() {
  const {
    cart,
    isLoading,
    mutatingItemId,
    actionError,
    isDrawerOpen,
    closeDrawer,
    updateItemQuantity,
    removeItem,
    restoreFocusToTrigger,
  } = useCart();

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isDrawerOpen) {
      if (wasOpenRef.current) {
        restoreFocusToTrigger();
      }
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    closeBtnRef.current?.focus();
    const rafId = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          !drawerRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (
          document.activeElement === last ||
          !drawerRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDrawerOpen, closeDrawer, restoreFocusToTrigger]);

  if (!isDrawerOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-70 flex justify-end">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={closeDrawer}
        className="fixed inset-0 bg-black/75 backdrop-blur-xs transition-opacity"
      />

      {/* Drawer Panel */}
      <div
        ref={drawerRef}
        id="bag-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-ph-border bg-[#09090B] text-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-ph-border px-5 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-sans text-base font-semibold tracking-tight text-white">
              Shopping Bag
            </h2>
            <span className="text-xs text-zinc-400">
              {cart.totalQuantity} {cart.totalQuantity === 1 ? "item" : "items"}
            </span>
          </div>

          <IconButton
            ref={closeBtnRef}
            type="button"
            variant="ghost"
            size="md"
            aria-label="Close shopping bag"
            onClick={closeDrawer}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>

        {/* Notices / Error Alerts */}
        {(actionError || cart.mergedNotice) && (
          <div className="space-y-2 border-b border-ph-border px-5 py-3">
            {actionError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-900/80 bg-red-950/50 px-3 py-2 text-xs text-red-200"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            )}
            {cart.mergedNotice && (
              <p
                role="status"
                className="rounded-lg border border-zinc-800 bg-[#121214] px-3 py-2 text-xs text-zinc-300"
              >
                {cart.mergedNotice}
              </p>
            )}
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="flex gap-4 rounded-xl border border-zinc-800/70 bg-[#121214] p-3 animate-pulse"
                >
                  <div className="h-24 w-20 rounded-lg bg-zinc-800" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-4 w-3/4 rounded bg-zinc-800" />
                    <div className="h-3 w-1/2 rounded bg-zinc-800" />
                  </div>
                </div>
              ))}
            </div>
          ) : cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-zinc-800 bg-[#121214] text-zinc-400">
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-white">
                  Your bag is empty
                </p>
                <p className="max-w-xs text-xs text-zinc-400 leading-relaxed">
                  Explore limited PRIME.HOOD drops and heavy cotton silhouettes.
                </p>
              </div>
              <Link
                href="/collections"
                onClick={closeDrawer}
                className="inline-flex items-center gap-2 rounded-full bg-[#FAFAFA] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#09090B] hover:bg-zinc-200 transition-colors"
              >
                <span>Browse Collections</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {cart.items.map((item) => {
                const isBusy = mutatingItemId === item.id;
                const variantBits = [
                  item.size ? `Size ${item.size}` : null,
                  item.colour,
                ].filter(Boolean);

                return (
                  <li
                    key={item.id}
                    className="flex gap-3.5 rounded-xl border border-zinc-800/90 bg-[#121214] p-3"
                  >
                    {/* Thumbnail */}
                    <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-zinc-900 border border-zinc-800/80">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] uppercase tracking-widest text-zinc-600">
                          PH
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {item.productSlug ? (
                            <Link
                              href={`/products/${item.productSlug}`}
                              onClick={closeDrawer}
                              className="block truncate text-sm font-semibold text-white hover:text-[#F59E0B] transition-colors"
                            >
                              {item.productName}
                            </Link>
                          ) : (
                            <p className="truncate text-sm font-semibold text-zinc-400">
                              {item.productName}
                            </p>
                          )}
                          {variantBits.length > 0 && (
                            <p className="mt-0.5 text-xs text-zinc-400">
                              {variantBits.join(" · ")}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void removeItem(item.id)}
                          aria-label={`Remove ${item.productName}`}
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400 disabled:opacity-40 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {item.status !== "ok" && (
                        <div className="pt-0.5">
                          <Badge
                            variant={item.status === "insufficient_stock" ? "limited" : "error"}
                            size="sm"
                          >
                            {item.status === "unavailable"
                              ? "No longer available"
                              : item.status === "out_of_stock"
                                ? "Out of stock"
                                : `Only ${item.availableStock} left`}
                          </Badge>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        {/* Stepper */}
                        <div className="inline-flex items-center rounded-lg border border-zinc-800 bg-[#09090B]">
                          <button
                            type="button"
                            disabled={isBusy || item.quantity <= 1}
                            onClick={() =>
                              void updateItemQuantity(item.id, item.quantity - 1)
                            }
                            aria-label={`Decrease quantity for ${item.productName}`}
                            className="flex h-7 w-7 items-center justify-center text-zinc-400 hover:text-white disabled:opacity-35"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <span
                            aria-label={`Quantity for ${item.productName}`}
                            className="w-7 text-center text-xs font-medium text-white"
                          >
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={
                              isBusy ||
                              item.status === "unavailable" ||
                              item.status === "out_of_stock" ||
                              item.quantity >= item.maxQuantity
                            }
                            onClick={() =>
                              void updateItemQuantity(item.id, item.quantity + 1)
                            }
                            aria-label={`Increase quantity for ${item.productName}`}
                            className="flex h-7 w-7 items-center justify-center text-zinc-400 hover:text-white disabled:opacity-35"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>

                        <p className="text-sm font-semibold text-white">
                          {formatINR(item.lineTotalPaise)}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {cart.items.length > 0 && (
          <div className="border-t border-ph-border bg-[#09090B] px-5 py-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs uppercase tracking-[0.16em] text-zinc-400">
                Subtotal
              </span>
              <span className="font-sans text-lg font-bold text-white">
                {formatINR(cart.subtotalPaise)}
              </span>
            </div>
            <p className="text-xs text-zinc-500">
              Applicable shipping charges calculate at checkout before payment.
            </p>

            {!cart.checkoutReady && (
              <p className="text-xs text-amber-400">
                Resolve unavailable or out-of-stock items to continue.
              </p>
            )}

            <div className="grid gap-2.5 pt-1">
              <Link
                href="/cart"
                onClick={closeDrawer}
                className="inline-flex h-11 items-center justify-center rounded border border-zinc-700 bg-[#121214] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:border-zinc-500 transition-colors"
              >
                View Full Bag
              </Link>

              {!cart.isAuthenticated && cart.checkoutReady && (
                <Link
                  href="/login?redirectTo=/cart"
                  onClick={closeDrawer}
                  className="inline-flex h-11 items-center justify-center rounded bg-white px-4 text-xs font-semibold uppercase tracking-[0.14em] text-black hover:bg-zinc-200 transition-colors"
                >
                  Sign in to Checkout
                </Link>
              )}

              {cart.isAuthenticated && cart.checkoutReady && cart.checkoutAvailable && (
                <Link
                  href="/checkout"
                  onClick={closeDrawer}
                  className={buttonVariants({ variant: "primary", size: "lg", className: "w-full" })}
                >
                  Proceed to Checkout
                </Link>
              )}

              {cart.isAuthenticated && cart.checkoutReady && !cart.checkoutAvailable && (
                <p className="rounded-lg border border-zinc-800 bg-[#121214] px-3 py-2 text-center text-[11px] text-zinc-400">
                  Bag validated — online checkout opens in the next phase.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
