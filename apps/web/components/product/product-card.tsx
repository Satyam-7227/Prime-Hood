import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { BrandWordmark } from "@/components/ui/brand-wordmark";
import { formatINR } from "@/lib/utils";

export interface ProductCardProps {
  name: string;
  slug: string;
  pricePaise: number | null;
  compareAtPaise?: number | null;
  coverStorageKey?: string | null;
  coverAlt?: string | null;
  hasStock: boolean;
  variantCount?: number;
  category?: string | null;
}

export function ProductCard({
  name,
  slug,
  pricePaise,
  compareAtPaise,
  coverStorageKey,
  coverAlt,
  hasStock,
  variantCount,
  category,
}: ProductCardProps) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const imageUrl =
    coverStorageKey && supabaseUrl && !supabaseUrl.includes("placeholder.supabase.co")
      ? `${supabaseUrl}/storage/v1/object/public/product-assets/${coverStorageKey}`
      : null;

  return (
    <Link
      href={`/products/${slug}`}
      className="group block focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white rounded-lg"
    >
      <div className="aspect-[4/5] bg-ph-surface border border-ph-border rounded-lg overflow-hidden relative mb-3.5 group-hover:border-zinc-700 transition-colors">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={coverAlt ?? name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-ph-surface to-ph-graphite">
            <BrandWordmark size="sm" className="opacity-70" />
            <span className="mt-2 text-[11px] text-ph-subtle/70">
              Garment imagery pending
            </span>
          </div>
        )}

        {!hasStock && (
          <div className="absolute top-3 left-3">
            <Badge variant="oos" size="sm">
              Sold Out
            </Badge>
          </div>
        )}
      </div>

      <div className="space-y-1">
        {category && (
          <p className="text-[11px] uppercase tracking-[0.16em] text-ph-subtle truncate">
            {category}
          </p>
        )}
        <h3 className="text-sm sm:text-base font-medium text-white group-hover:text-ph-bone transition-colors truncate">
          {name}
        </h3>
        <div className="flex items-baseline justify-between gap-2 pt-0.5">
          {pricePaise !== null ? (
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-medium text-ph-muted">
                {formatINR(pricePaise)}
              </span>
              {compareAtPaise != null && compareAtPaise > pricePaise && (
                <span className="text-xs text-ph-subtle line-through">
                  {formatINR(compareAtPaise)}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-ph-subtle">Price unavailable</span>
          )}

          {variantCount != null && variantCount > 1 && (
            <span className="text-[11px] text-ph-subtle">
              {variantCount} variants
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
