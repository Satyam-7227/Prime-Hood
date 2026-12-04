"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Heart, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/utils";

export interface WishlistDisplayItem {
  id: string;
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  brand: string | null;
  variantLabel: string | null;
  pricePaise: number;
  compareAtPaise: number | null;
  imageUrl: string | null;
  inStock: boolean;
  savedAt: string;
}

export function WishlistGrid({
  initialItems,
}: {
  initialItems: WishlistDisplayItem[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<WishlistDisplayItem[]>(initialItems);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleRemove(item: WishlistDisplayItem) {
    setRemovingId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/account/wishlist", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setErrorMsg(data.error ?? "Could not remove item from wishlist.");
        return;
      }

      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
      router.refresh();
    } catch {
      setErrorMsg("Network error while updating wishlist.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Curated Selection
          </p>
          <h2 className="mt-1 font-sans text-xl font-semibold text-white sm:text-2xl">
            Saved Wishlist
          </h2>
        </div>
        <span className="text-xs text-zinc-400">
          {items.length} {items.length === 1 ? "piece" : "pieces"}
        </span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-900/80 bg-red-950/40 px-4 py-3 text-sm text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#09090B] px-6 py-14 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-800 bg-[#121214] text-zinc-400">
            <Heart className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-base font-medium text-white">
            Your wishlist is empty
          </h3>
          <p className="mx-auto max-w-md text-sm text-zinc-400">
            Save garments and upcoming drops from any product page to revisit sizes and restocks later.
          </p>
          <div className="pt-2">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 rounded-full bg-[#FAFAFA] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#09090B] hover:bg-zinc-200 transition-colors"
            >
              <span>Explore Catalogue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isRemoving = removingId === item.id;
            const hasDiscount =
              item.compareAtPaise !== null &&
              item.compareAtPaise > item.pricePaise;

            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#09090B] transition-colors hover:border-zinc-700"
              >
                <Link
                  href={`/products/${item.slug}`}
                  className="relative aspect-[4/5] w-full overflow-hidden bg-[#121214]"
                >
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs uppercase tracking-[0.2em] text-zinc-600">
                      PRIME.HOOD
                    </div>
                  )}

                  <div className="absolute left-3 top-3">
                    <Badge
                      variant={item.inStock ? "default" : "oos"}
                      size="sm"
                    >
                      {item.inStock ? "Available" : "Sold Out"}
                    </Badge>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                  <div className="space-y-1">
                    {item.brand && (
                      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">
                        {item.brand}
                      </p>
                    )}
                    <Link
                      href={`/products/${item.slug}`}
                      className="block font-sans text-sm font-semibold text-white hover:text-[#F59E0B] transition-colors line-clamp-1"
                    >
                      {item.name}
                    </Link>
                    {item.variantLabel && (
                      <p className="text-xs text-zinc-400">{item.variantLabel}</p>
                    )}
                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="text-sm font-semibold text-white">
                        {formatINR(item.pricePaise)}
                      </span>
                      {hasDiscount && item.compareAtPaise && (
                        <span className="text-xs text-zinc-500 line-through">
                          {formatINR(item.compareAtPaise)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                    <Link
                      href={`/products/${item.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-white hover:text-[#F59E0B] transition-colors"
                    >
                      <span>View Piece</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      disabled={isRemoving}
                      onClick={() => handleRemove(item)}
                      aria-label={`Remove ${item.name} from wishlist`}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-900 hover:text-red-400 disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isRemoving ? "Removing..." : "Remove"}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
