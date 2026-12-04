"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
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
import { formatINR } from "@/lib/utils";

export function CartPageClient() {
  const {
    cart,
    isLoading,
    mutatingItemId,
    actionError,
    clearError,
    updateItemQuantity,
    removeItem,
    refreshCart,
  } = useCart();

  // Revalidate stock & pricing whenever visiting /cart directly
  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  return (
    <div className="bg-ph-black text-ph-text">
      <div className="container-ph py-10 sm:py-14 space-y-8">
        {/* Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ph-border pb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F59E0B]">
              PRIME.HOOD Selection
            </p>
            <h1 className="mt-1.5 font-sans text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Your Bag
            </h1>
            {!isLoading && cart.totalQuantity > 0 && (
              <p className="mt-1 text-sm text-zinc-400">
                {cart.totalQuantity} {cart.totalQuantity === 1 ? "piece" : "pieces"} selected
              </p>
            )}
          </div>

          <Link
            href="/collections"
            className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Continue shopping</span>
          </Link>
        </header>

        {/* Action Errors & Merge Notices */}
        {actionError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-2xl border border-red-900/80 bg-red-950/40 px-4 py-3.5 text-sm text-red-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss error message"
              className="rounded p-1 text-red-300 hover:bg-red-900/40 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {cart.mergedNotice && (
          <div
            role="status"
            className="rounded-2xl border border-zinc-800 bg-[#09090B] px-4 py-3 text-sm text-zinc-300"
          >
            {cart.mergedNotice}
          </div>
        )}

        {isLoading ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="flex gap-5 rounded-2xl border border-zinc-800 bg-[#09090B] p-5 animate-pulse"
                >
                  <div className="h-32 w-24 rounded-xl bg-zinc-800" />
                  <div className="flex-1 space-y-3 py-2">
                    <div className="h-5 w-1/2 rounded bg-zinc-800" />
                    <div className="h-4 w-1/3 rounded bg-zinc-800" />
                    <div className="h-8 w-28 rounded bg-zinc-800" />
                  </div>
                </div>
              ))}
            </div>
            <div className="lg:col-span-4 rounded-2xl border border-zinc-800 bg-[#09090B] p-6 h-64 animate-pulse" />
          </div>
        ) : cart.items.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-zinc-800 bg-[#09090B] px-6 py-16 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-zinc-800 bg-[#121214] text-zinc-400">
              <ShoppingBag className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-sans text-xl font-semibold text-white">
                Your bag is{" "}
                <span className="font-serif italic font-normal text-zinc-300">
                  empty.
                </span>
              </h2>
              <p className="mx-auto max-w-md text-sm text-zinc-400">
                Add heavyweight streetwear pieces from our current drops to review sizing, live availability, and pricing here.
              </p>
            </div>
            <div className="pt-2">
              <Link
                href="/collections"
                className="inline-flex items-center gap-2 rounded-full bg-[#FAFAFA] px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#09090B] hover:bg-zinc-200 transition-colors"
              >
                <span>Browse Collections</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Cart Lines */}
            <div className="lg:col-span-8 space-y-4">
              {cart.items.map((item) => {
                const isBusy = mutatingItemId === item.id;
                const isLowStock =
                  item.status === "ok" &&
                  item.availableStock > 0 &&
                  item.availableStock <= 3;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-[#09090B] p-4 sm:flex-row sm:gap-5 sm:p-5"
                  >
                    {/* Thumbnail */}
                    <div className="h-36 w-28 shrink-0 overflow-hidden rounded-xl border border-zinc-800 bg-[#121214]">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs uppercase tracking-[0.2em] text-zinc-600">
                          PRIME.HOOD
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          {item.productSlug ? (
                            <Link
                              href={`/products/${item.productSlug}`}
                              className="block font-sans text-base font-semibold text-white hover:text-[#F59E0B] transition-colors"
                            >
                              {item.productName}
                            </Link>
                          ) : (
                            <h2 className="font-sans text-base font-semibold text-zinc-400">
                              {item.productName}
                            </h2>
                          )}

                          <p className="text-xs text-zinc-400">
                            {item.size ? `Size ${item.size}` : ""}
                            {item.size && item.colour ? " · " : ""}
                            {item.colour ?? ""}
                            {item.fit ? ` · ${item.fit}` : ""}
                          </p>
                          <p className="text-[11px] font-mono text-zinc-500">
                            SKU: {item.sku}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="font-sans text-base font-semibold text-white">
                            {formatINR(item.lineTotalPaise)}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {formatINR(item.unitPricePaise)} each
                          </p>
                        </div>
                      </div>

                      {/* Stock status & actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="inline-flex items-center rounded-xl border border-zinc-800 bg-[#121214]">
                            <button
                              type="button"
                              disabled={isBusy || item.quantity <= 1}
                              onClick={() =>
                                void updateItemQuantity(item.id, item.quantity - 1)
                              }
                              aria-label={`Decrease quantity for ${item.productName}`}
                              className="flex h-9 w-9 items-center justify-center text-zinc-300 hover:text-white disabled:opacity-35"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span
                              aria-label={`Quantity for ${item.productName}`}
                              className="w-9 text-center text-sm font-medium text-white"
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
                              className="flex h-9 w-9 items-center justify-center text-zinc-300 hover:text-white disabled:opacity-35"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          {item.status === "unavailable" && (
                            <Badge variant="error" size="sm">
                              Item unavailable — remove to continue
                            </Badge>
                          )}
                          {item.status === "out_of_stock" && (
                            <Badge variant="error" size="sm">
                              Out of stock
                            </Badge>
                          )}
                          {item.status === "insufficient_stock" && (
                            <Badge variant="limited" size="sm">
                              Only {item.availableStock} left in stock
                            </Badge>
                          )}
                          {isLowStock && (
                            <Badge variant="limited" size="sm">
                              Low stock · {item.availableStock} left
                            </Badge>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void removeItem(item.id)}
                          aria-label={`Remove ${item.productName} from bag`}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-zinc-900 hover:text-red-400 disabled:opacity-40 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Summary Column */}
            <aside className="lg:col-span-4 rounded-2xl border border-zinc-800 bg-[#09090B] p-6 space-y-5 lg:sticky lg:top-24">
              <h2 className="border-b border-zinc-800/80 pb-4 text-sm font-semibold uppercase tracking-[0.16em] text-white">
                Order Summary
              </h2>

              <dl className="space-y-3 text-sm">
                <div className="flex justify-between text-zinc-400">
                  <dt>Subtotal ({cart.totalQuantity} items)</dt>
                  <dd className="font-semibold text-white">
                    {formatINR(cart.subtotalPaise)}
                  </dd>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <dt>Shipping</dt>
                  <dd className="text-zinc-300">Calculated at checkout</dd>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <dt>Taxes</dt>
                  <dd className="text-zinc-300">Included in MRP</dd>
                </div>
                <div className="flex justify-between border-t border-zinc-800 pt-3 text-base font-bold text-white">
                  <dt>Estimated Subtotal</dt>
                  <dd>{formatINR(cart.subtotalPaise)}</dd>
                </div>
              </dl>

              {!cart.checkoutReady && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-900/70 bg-amber-950/30 px-3.5 py-3 text-xs text-amber-200 leading-relaxed"
                >
                  Please remove unavailable or out-of-stock items and adjust quantities above before proceeding to checkout.
                </div>
              )}

              {!cart.isAuthenticated && cart.checkoutReady && (
                <div className="space-y-2.5">
                  <Link
                    href="/login?redirectTo=/cart"
                    className={buttonVariants({ variant: "primary", size: "lg", className: "w-full" })}
                  >
                    Sign in to Checkout
                  </Link>
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    Your guest bag stays preserved and merges automatically into your account when you sign in.
                  </p>
                </div>
              )}

              {cart.isAuthenticated && cart.checkoutReady && cart.checkoutAvailable && (
                <Link
                  href="/checkout"
                  className={buttonVariants({ variant: "primary", size: "lg", className: "w-full" })}
                >
                  Proceed to Checkout
                </Link>
              )}

              {cart.isAuthenticated && cart.checkoutReady && !cart.checkoutAvailable && (
                <div className="rounded-xl border border-zinc-800 bg-[#121214] px-4 py-3 text-xs text-zinc-400 leading-relaxed">
                  Your bag prices and stock availability are validated server-side. Checkout &amp; Razorpay payment launch in the next phase.
                </div>
              )}

              <p className="text-[11px] text-zinc-500">
                Stock is held only during checkout initiation, not while browsing.
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
