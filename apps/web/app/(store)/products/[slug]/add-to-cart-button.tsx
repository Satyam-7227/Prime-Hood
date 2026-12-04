"use client";

import { useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatINR } from "@/lib/utils";
import type { CartPayload } from "@/lib/cart/types";

export interface AddToCartVariant {
  id: string;
  sku: string;
  size: string;
  colour: string;
  fit: string;
  pricePaise: number;
  compareAtPaise: number | null;
  weightGrams?: number | null;
  ats: number; // Server-provided display estimate only; authoritative check occurs server-side at checkout
}

interface Props {
  productId: string;
  productSlug?: string;
  variants: AddToCartVariant[];
  availableSizes: string[];
  availableColours: string[];
  fallbackPricePaise?: number | null;
  fallbackCompareAtPaise?: number | null;
  gstRateBps?: number;
  onVariantSelect?: (variant: AddToCartVariant | null) => void;
}

/**
 * Client-side Variant Selector & Add to Bag panel.
 *
 * SECURITY NOTE: ATS and prices shown here come from the server and are for
 * display only. Price snapshots and inventory reservations remain strictly
 * enforced server-side in /api/cart/add and /api/checkout/begin.
 */
export function AddToCartButton({
  productSlug,
  variants,
  availableSizes,
  availableColours,
  fallbackPricePaise = null,
  fallbackCompareAtPaise = null,
  gstRateBps,
  onVariantSelect,
}: Props) {
  const initialColour = availableColours[0] ?? "";
  const initialSize =
    availableSizes.length === 1
      ? availableSizes[0]
      : availableSizes.length === 0
        ? ""
        : "";

  const { hydrateCart, openDrawer, refreshCart } = useCart();
  const [selectedColour, setSelectedColour] = useState<string>(initialColour);
  const [selectedSize, setSelectedSize] = useState<string>(initialSize);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error" | "auth";
    text: string;
  } | null>(null);

  const hasSizes = availableSizes.length > 0;
  const hasColours = availableColours.length > 0;

  const selectedVariant =
    variants.find((v) => {
      const colourMatch = hasColours ? v.colour === selectedColour : true;
      const sizeMatch = hasSizes ? v.size === selectedSize : true;
      return colourMatch && sizeMatch;
    }) ?? null;

  const totalAnyStock = variants.some((v) => v.ats > 0);
  const maxSelectableQty = selectedVariant
    ? Math.max(1, Math.min(10, selectedVariant.ats))
    : 10;

  const isInStock = selectedVariant ? selectedVariant.ats > 0 : false;
  const isLowStock = selectedVariant
    ? selectedVariant.ats > 0 && selectedVariant.ats <= 3
    : false;

  const displayPricePaise = selectedVariant?.pricePaise ?? fallbackPricePaise;
  const rawCompareAt =
    selectedVariant?.compareAtPaise ?? fallbackCompareAtPaise;
  const displayCompareAtPaise =
    displayPricePaise !== null &&
    rawCompareAt !== null &&
    rawCompareAt !== undefined &&
    rawCompareAt > displayPricePaise
      ? rawCompareAt
      : null;

  function selectColour(colour: string) {
    setSelectedColour(colour);
    setMessage(null);

    // Keep current size if still available for the newly selected colour; otherwise clear
    const keepsSize =
      selectedSize &&
      variants.some(
        (v) => v.colour === colour && v.size === selectedSize && v.ats > 0
      );

    const nextSize = keepsSize
      ? selectedSize
      : availableSizes.length === 1
        ? availableSizes[0]
        : "";

    setSelectedSize(nextSize);
    setQuantity(1);

    const matched =
      variants.find(
        (v) =>
          v.colour === colour && (hasSizes ? v.size === nextSize : true)
      ) ??
      variants.find((v) => v.colour === colour) ??
      null;
    onVariantSelect?.(matched);
  }

  function selectSize(size: string) {
    setSelectedSize(size);
    setQuantity(1);
    setMessage(null);
    const matched =
      variants.find(
        (v) =>
          (hasColours ? v.colour === selectedColour : true) && v.size === size
      ) ?? null;
    onVariantSelect?.(matched);
  }

  async function handleAddToCart() {
    if (variants.length === 0) {
      setMessage({
        type: "error",
        text: "No purchasable variants are active for this item.",
      });
      return;
    }

    if (hasSizes && !selectedSize) {
      setMessage({ type: "error", text: "Please select a size." });
      return;
    }

    if (!selectedVariant || selectedVariant.ats <= 0) {
      setMessage({
        type: "error",
        text: "Selected variant is currently out of stock.",
      });
      return;
    }

    setAdding(true);
    setMessage(null);

    try {
      const res = await fetch("/api/cart/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: selectedVariant.id, quantity }),
      });

      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          cart?: CartPayload;
        };
        if (data.cart) {
          hydrateCart(data.cart);
        } else {
          void refreshCart();
        }
        setMessage({
          type: "success",
          text: "Added to your shopping bag.",
        });
        openDrawer();
      } else if (res.status === 401) {
        setMessage({
          type: "auth",
          text: "Sign in to save items to your bag while guest checkout is completed.",
        });
      } else {
        const err = await res.json().catch(() => ({}));
        setMessage({
          type: "error",
          text: err.error ?? "Could not add item to your bag.",
        });
      }
    } catch {
      setMessage({
        type: "error",
        text: "Network error. Please try again.",
      });
    } finally {
      setAdding(false);
    }
  }

  if (variants.length === 0) {
    return (
      <div className="bg-ph-graphite border border-ph-border rounded-lg p-5 text-sm text-ph-muted">
        This piece does not currently have active variants available for purchase.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dynamic Price Block */}
      {displayPricePaise !== null && (
        <div className="space-y-1">
          <div className="flex items-baseline gap-3">
            <span className="font-sans text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              {formatINR(displayPricePaise * (selectedVariant ? quantity : 1))}
            </span>
            {displayCompareAtPaise !== null && (
              <span className="text-base sm:text-lg text-ph-subtle line-through">
                {formatINR(
                  displayCompareAtPaise * (selectedVariant ? quantity : 1)
                )}
              </span>
            )}
          </div>
          <p className="text-xs text-ph-subtle">
            {gstRateBps
              ? `Inclusive of ${(gstRateBps / 100).toFixed(0)}% GST`
              : "Inclusive of applicable GST"}
          </p>
        </div>
      )}

      {/* Colour Selector */}
      {hasColours && (
        <div className="space-y-2.5">
          <p className="text-xs uppercase tracking-[0.14em] text-ph-subtle">
            Colour:{" "}
            <span className="text-white font-medium normal-case tracking-normal ml-1">
              {selectedColour}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {availableColours.map((colour) => {
              const colourHasStock = variants.some(
                (v) => v.colour === colour && v.ats > 0
              );
              const isSelected = selectedColour === colour;
              return (
                <button
                  key={colour}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selectColour(colour)}
                  className={cn(
                    "px-4 py-2 rounded border text-xs sm:text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
                    isSelected
                      ? "border-white bg-white text-black"
                      : colourHasStock
                        ? "border-ph-border bg-ph-surface text-ph-muted hover:border-zinc-500 hover:text-white"
                        : "border-ph-border/60 bg-ph-graphite text-ph-subtle"
                  )}
                >
                  {colour}
                  {!colourHasStock && " (Out of stock)"}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Size Selector */}
      {hasSizes && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.14em] text-ph-subtle">
              Size:{" "}
              <span className="text-white font-medium normal-case tracking-normal ml-1">
                {selectedSize || "Select size"}
              </span>
            </p>
            <Link
              href="/policies/size-guide"
              className="text-xs text-ph-muted hover:text-white underline underline-offset-4 transition-colors"
            >
              Size &amp; Fit Guide
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            {availableSizes.map((size) => {
              const variant = variants.find(
                (v) =>
                  v.size === size &&
                  (hasColours ? v.colour === selectedColour : true)
              );
              const exists = Boolean(variant);
              const ats = variant?.ats ?? 0;
              const unavailable = !exists || ats <= 0;
              const isSelected = selectedSize === size;

              return (
                <button
                  key={size}
                  type="button"
                  disabled={unavailable}
                  aria-pressed={isSelected}
                  aria-label={
                    unavailable
                      ? `Size ${size} unavailable`
                      : `Select size ${size}`
                  }
                  onClick={() => !unavailable && selectSize(size)}
                  className={cn(
                    "min-w-13 h-10 px-3 rounded border text-xs sm:text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
                    isSelected && !unavailable
                      ? "border-white bg-white text-black cursor-pointer"
                      : unavailable
                        ? "border-ph-border/50 bg-ph-graphite/50 text-ph-subtle/60 line-through cursor-not-allowed"
                        : "border-ph-border bg-ph-surface text-ph-muted hover:border-zinc-400 hover:text-white cursor-pointer"
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Honest Inventory Status & Variant Metadata */}
      <div className="flex flex-wrap items-center gap-2.5">
        {selectedVariant ? (
          <>
            {!isInStock ? (
              <Badge variant="oos" size="md">
                Out of stock
              </Badge>
            ) : isLowStock ? (
              <Badge variant="limited" size="md">
                Low stock · {selectedVariant.ats} left
              </Badge>
            ) : (
              <Badge variant="success" size="md">
                In stock
              </Badge>
            )}
            <span className="text-xs text-ph-subtle">
              SKU: <span className="text-ph-muted">{selectedVariant.sku}</span>
            </span>
            {selectedVariant.fit && (
              <span className="text-xs text-ph-subtle">
                · Fit: <span className="text-ph-muted">{selectedVariant.fit}</span>
              </span>
            )}
          </>
        ) : (
          <p className="text-xs text-ph-subtle">
            {!totalAnyStock
              ? "Currently out of stock across all sizes."
              : "Select a size to view stock status and SKU."}
          </p>
        )}
      </div>

      {/* Quantity + Add to Bag */}
      <div className="flex flex-col sm:flex-row gap-3 pt-1">
        <div className="inline-flex items-center justify-between sm:justify-start border border-ph-border bg-ph-surface rounded h-12 px-1">
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1 || !isInStock}
            className="w-10 h-10 inline-flex items-center justify-center text-ph-muted hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span
            aria-label="Selected quantity"
            className="w-9 text-center text-sm font-medium text-white"
          >
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => setQuantity((q) => Math.min(maxSelectableQty, q + 1))}
            disabled={quantity >= maxSelectableQty || !isInStock}
            className="w-10 h-10 inline-flex items-center justify-center text-ph-muted hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <Button
          type="button"
          variant="primary"
          size="lg"
          isLoading={adding}
          disabled={adding || (hasSizes && !selectedSize) || !isInStock}
          onClick={handleAddToCart}
          className="flex-1 gap-2"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          <span>
            {adding
              ? "Adding…"
              : hasSizes && !selectedSize
                ? "Select a size"
                : !isInStock
                  ? "Out of Stock"
                  : "Add to Bag"}
          </span>
        </Button>
      </div>

      {/* Honest Feedback Banner */}
      {message && (
        <div
          role="status"
          className={cn(
            "rounded-lg border p-3.5 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2",
            message.type === "success"
              ? "bg-ph-success/10 border-ph-success/30 text-ph-success"
              : message.type === "auth"
                ? "bg-ph-surface border-ph-border text-ph-muted"
                : "bg-ph-error/10 border-ph-error/30 text-ph-error"
          )}
        >
          <span>{message.text}</span>
          {message.type === "success" && (
            <Link
              href="/cart"
              className="font-semibold text-white underline underline-offset-4"
            >
              View Bag →
            </Link>
          )}
          {message.type === "auth" && (
            <Link
              href={
                productSlug
                  ? `/login?redirectTo=${encodeURIComponent(`/products/${productSlug}`)}`
                  : "/login"
              }
              className="font-semibold text-white underline underline-offset-4"
            >
              Sign in →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
