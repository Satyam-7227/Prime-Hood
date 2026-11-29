"use client";

import { useState } from "react";
import Link from "next/link";
import { formatINR } from "@/lib/utils/index";
import { cn } from "@/lib/utils/index";

interface Variant {
  id: string;
  sku: string;
  size: string;
  colour: string;
  fit: string;
  pricePaise: number;
  compareAtPaise: number | null;
  ats: number; // Available-to-sell (from server — do NOT trust for final checkout)
}

interface Props {
  productId: string;
  variants: Variant[];
  availableSizes: string[];
  availableColours: string[];
}

/**
 * Client-side Add to Cart button.
 *
 * SECURITY NOTE: ATS shown here is a display estimate from the server.
 * The actual stock check and reservation happen server-side at checkout.
 * Never use this count as the inventory authority.
 */
export function AddToCartButton({ variants, availableSizes, availableColours }: Props) {
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColour, setSelectedColour] = useState<string>(availableColours[0] ?? "");
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const selectedVariant = variants.find(
    (v) => v.size === selectedSize && v.colour === selectedColour
  );

  const isInStock = selectedVariant ? selectedVariant.ats > 0 : false;
  const isLowStock = selectedVariant ? selectedVariant.ats > 0 && selectedVariant.ats <= 3 : false;

  async function handleAddToCart() {
    if (!selectedVariant) {
      setMessage({ type: "error", text: "Please select a size." });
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
        setMessage({ type: "success", text: "Added to cart! 🛒" });
        setTimeout(() => setMessage(null), 3000);
      } else {
        const err = await res.json();
        setMessage({ type: "error", text: err.error ?? "Could not add to cart." });
      }
    } catch {
      setMessage({ type: "error", text: "Network error. Please try again." });
    }

    setAdding(false);
  }

  return (
    <div className="space-y-4">
      {/* Colour selection */}
      {availableColours.length > 1 && (
        <div>
          <p className="text-sm text-zinc-300 mb-2">
            Colour: <span className="font-medium text-white">{selectedColour}</span>
          </p>
          <div className="flex gap-2 flex-wrap">
            {availableColours.map((colour) => (
              <button
                key={colour}
                onClick={() => { setSelectedColour(colour); setSelectedSize(""); }}
                className={cn(
                  "px-4 py-1.5 rounded border text-sm transition-colors",
                  selectedColour === colour
                    ? "border-white bg-white text-black font-medium"
                    : "border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-white"
                )}
              >
                {colour}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Size selection */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm text-zinc-300">
            Size: <span className="font-medium text-white">{selectedSize || "Select size"}</span>
          </p>
          <Link href="/policies/size-guide" className="text-xs text-zinc-500 underline">Size guide</Link>
        </div>
        <div className="flex gap-2 flex-wrap">
          {availableSizes.map((size) => {
            const v = variants.find((v) => v.size === size && v.colour === selectedColour);
            const ats = v?.ats ?? 0;
            const outOfStock = ats === 0;

            return (
              <button
                key={size}
                onClick={() => !outOfStock && setSelectedSize(size)}
                disabled={outOfStock}
                className={cn(
                  "w-14 h-10 rounded border text-sm font-medium transition-colors",
                  selectedSize === size
                    ? "border-white bg-white text-black"
                    : outOfStock
                    ? "border-zinc-800 text-zinc-700 line-through cursor-not-allowed"
                    : "border-zinc-700 text-zinc-300 hover:border-zinc-400 hover:text-white"
                )}
              >
                {size}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stock indicator */}
      {selectedVariant && (
        <p className={cn("text-xs", isLowStock ? "text-yellow-400" : isInStock ? "text-green-400" : "text-red-400")}>
          {!isInStock ? "Out of stock" : isLowStock ? `Only ${selectedVariant.ats} left!` : "In stock"}
        </p>
      )}

      {/* Quantity */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-zinc-400">Qty:</span>
        <div className="flex items-center border border-zinc-700 rounded">
          <button
            onClick={() => setQuantity(Math.max(1, quantity - 1))}
            className="w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-white"
          >−</button>
          <span className="w-10 text-center text-white">{quantity}</span>
          <button
            onClick={() => setQuantity(Math.min(10, quantity + 1))}
            className="w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-white"
          >+</button>
        </div>
      </div>

      {/* Price display */}
      {selectedVariant && (
        <div className="flex items-baseline gap-3">
          <span className="text-xl font-bold">{formatINR(selectedVariant.pricePaise * quantity)}</span>
          {selectedVariant.compareAtPaise && (
            <span className="text-sm text-zinc-500 line-through">
              {formatINR(selectedVariant.compareAtPaise * quantity)}
            </span>
          )}
        </div>
      )}

      {/* Add to Cart CTA */}
      <button
        onClick={handleAddToCart}
        disabled={adding || !isInStock}
        className={cn(
          "w-full py-3.5 rounded font-semibold text-sm transition-colors",
          isInStock
            ? "bg-white text-black hover:bg-zinc-200 disabled:opacity-50"
            : "bg-zinc-800 text-zinc-500 cursor-not-allowed"
        )}
      >
        {adding ? "Adding…" : !selectedSize ? "Select a size" : !isInStock ? "Out of Stock" : "Add to Cart"}
      </button>

      {/* Feedback message */}
      {message && (
        <p className={cn("text-sm text-center", message.type === "success" ? "text-green-400" : "text-red-400")}>
          {message.text}
        </p>
      )}
    </div>
  );
}
