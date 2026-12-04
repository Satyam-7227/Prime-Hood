"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface WishlistToggleButtonProps {
  productId: string;
  productSlug: string;
  variantId?: string | null;
}

export function WishlistToggleButton({
  productId,
  productSlug,
  variantId = null,
}: WishlistToggleButtonProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadWishlistStatus() {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.user || !active) return;

        const res = await fetch("/api/account/wishlist", { cache: "no-store" });
        if (!res.ok || !active) return;

        const data = (await res.json()) as {
          items?: Array<{ product_id: string; variant_id: string | null }>;
        };

        const isSaved = (data.items ?? []).some(
          (item) =>
            item.product_id === productId &&
            (variantId ? item.variant_id === variantId || item.variant_id === null : true)
        );

        if (active) setSaved(isSaved);
      } catch {
        // Ignore silent status probe failures on public PDP.
      }
    }

    void loadWishlistStatus();
    return () => {
      active = false;
    };
  }, [productId, variantId]);

  async function handleToggle() {
    setStatusMessage(null);
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      router.push(`/login?redirectTo=${encodeURIComponent(`/products/${productSlug}`)}`);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/account/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          variantId,
          action: "toggle",
        }),
      });

      if (res.status === 401) {
        router.push(`/login?redirectTo=${encodeURIComponent(`/products/${productSlug}`)}`);
        return;
      }

      const data = (await res.json()) as { saved?: boolean; error?: string };
      if (!res.ok) {
        setStatusMessage(data.error ?? "Unable to update wishlist.");
        return;
      }

      const nextSaved = Boolean(data.saved);
      setSaved(nextSaved);
      setStatusMessage(nextSaved ? "Saved to wishlist." : "Removed from wishlist.");
    } catch {
      setStatusMessage("Network error while updating wishlist.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        aria-pressed={saved}
        className={cn(
          "inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] disabled:opacity-50",
          saved
            ? "border-[#F59E0B]/70 bg-[#121214] text-[#F59E0B] hover:border-[#F59E0B]"
            : "border-zinc-800 bg-transparent text-zinc-300 hover:border-zinc-600 hover:text-white"
        )}
      >
        <Heart
          className={cn("h-4 w-4", saved ? "fill-[#F59E0B] text-[#F59E0B]" : "")}
          aria-hidden="true"
        />
        <span>{saved ? "Saved in Wishlist" : "Save to Wishlist"}</span>
      </button>

      {statusMessage && (
        <p role="status" className="text-center text-xs text-zinc-400">
          {statusMessage}
        </p>
      )}
    </div>
  );
}
