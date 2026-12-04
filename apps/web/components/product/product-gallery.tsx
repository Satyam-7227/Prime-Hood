"use client";

import Image from "next/image";
import { BrandWordmark } from "@/components/ui/brand-wordmark";
import type { NormalizedMedia } from "@/lib/catalogue/types";
import { getProductAssetUrl } from "@/lib/catalogue/utils";
import { cn } from "@/lib/utils";

interface ProductGalleryProps {
  productName: string;
  media: NormalizedMedia[];
  activeMediaId: string | null;
  onSelectMedia: (mediaId: string) => void;
}

export function ProductGallery({
  productName,
  media,
  activeMediaId,
  onSelectMedia,
}: ProductGalleryProps) {
  const imageMedia = media.filter((m) => m.mediaType === "image");
  const list = imageMedia.length > 0 ? imageMedia : media;

  const activeItem =
    list.find((m) => m.id === activeMediaId) ?? list[0] ?? null;
  const activeUrl = getProductAssetUrl(activeItem?.storageKey);

  return (
    <div className="space-y-3.5">
      {/* Main Media Frame */}
      <div className="aspect-[4/5] bg-ph-surface border border-ph-border rounded-xl overflow-hidden relative">
        {activeItem && activeUrl ? (
          <Image
            src={activeUrl}
            alt={activeItem.altText ?? productName}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
            priority
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-ph-surface to-ph-graphite gap-2">
            <BrandWordmark size="md" className="opacity-70" />
            <span className="text-xs uppercase tracking-[0.14em] text-ph-subtle">
              Product imagery pending
            </span>
          </div>
        )}
      </div>

      {/* Thumbnail Navigation */}
      {list.length > 1 && (
        <div
          className="grid grid-cols-4 sm:grid-cols-5 gap-2.5"
          role="group"
          aria-label="Product media thumbnails"
        >
          {list.slice(0, 5).map((item, idx) => {
            const thumbUrl = getProductAssetUrl(item.storageKey);
            const isSelected = activeItem?.id === item.id;

            return (
              <button
                key={item.id}
                type="button"
                aria-label={`View image ${idx + 1} of ${productName}`}
                aria-pressed={isSelected}
                onClick={() => onSelectMedia(item.id)}
                className={cn(
                  "aspect-square rounded-lg overflow-hidden relative bg-ph-surface border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
                  isSelected
                    ? "border-white ring-1 ring-white/40"
                    : "border-ph-border hover:border-zinc-500 opacity-75 hover:opacity-100"
                )}
              >
                {thumbUrl ? (
                  <Image
                    src={thumbUrl}
                    alt={item.altText ?? `${productName} view ${idx + 1}`}
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-ph-subtle">
                    #{idx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
