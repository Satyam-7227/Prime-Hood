import { createPublicClient } from "@/lib/supabase/public";
import { normalizeCatalogueProduct } from "@/lib/catalogue/utils";
import { StoreShell } from "@/components/layout/store-shell";
import { HeroSection } from "@/components/home/hero-section";
import {
  CollectionsGrid,
  type CollectionCardItem,
} from "@/components/home/collections-grid";
import {
  LatestProducts,
  type LatestProductItem,
} from "@/components/home/latest-products";
import { BrandPhilosophy } from "@/components/home/brand-philosophy";
import { ScanYourStoryFeature } from "@/components/home/scan-your-story-feature";

// ISR — revalidate catalogue spotlight every 60 seconds
export const revalidate = 60;

export default async function HomePage() {
  const db = createPublicClient();

  let collections: CollectionCardItem[] = [];
  let latestProducts: LatestProductItem[] = [];

  if (db) {
    const [collectionsResult, productsResult] = await Promise.all([
      db
        .from("collections")
        .select("id, name, slug, description, image_key")
        .eq("status", "active")
        .order("sort_order")
        .limit(3),
      db
        .from("products")
        .select(
          `
          id, name, slug, category, created_at,
          product_variants (
            id, sku, size, colour, price_paise, compare_at_paise, active,
            inventory_balances ( on_hand, reserved, safety_stock )
          ),
          product_media ( storage_key, alt_text, sort_order, media_type )
        `
        )
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(4),
    ]);

    collections = collectionsResult.data ?? [];

    latestProducts = (productsResult.data ?? []).map((raw, idx) => {
      const normalized = normalizeCatalogueProduct(raw, idx);
      return {
        id: normalized.id,
        name: normalized.name,
        slug: normalized.slug,
        category: normalized.category,
        pricePaise: normalized.pricePaise,
        compareAtPaise: normalized.compareAtPaise,
        coverStorageKey: normalized.coverStorageKey,
        coverAlt: normalized.coverAlt,
        hasStock: normalized.hasStock,
        variantCount: normalized.variantCount,
      };
    });
  }

  return (
    <StoreShell>
      <HeroSection />
      <CollectionsGrid collections={collections} />
      <LatestProducts products={latestProducts} />
      <BrandPhilosophy />
      <ScanYourStoryFeature />
    </StoreShell>
  );
}
