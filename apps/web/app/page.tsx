import { createPublicClient } from "@/lib/supabase/public";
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
          id, name, slug, category,
          product_variants (
            id, price_paise, compare_at_paise, active,
            inventory_balances ( on_hand, reserved, safety_stock )
          ),
          product_media ( storage_key, alt_text, sort_order )
        `
        )
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(4),
    ]);

    collections = collectionsResult.data ?? [];

    latestProducts = (productsResult.data ?? []).map((product) => {
      const activeVariants = (product.product_variants ?? []).filter(
        (v) => v.active
      );

      const lowestVariant =
        activeVariants.length > 0
          ? activeVariants.reduce((min, v) =>
              v.price_paise < min.price_paise ? v : min
            )
          : null;

      const hasStock = activeVariants.some((v) => {
        const bal = Array.isArray(v.inventory_balances)
          ? v.inventory_balances[0]
          : v.inventory_balances;
        if (!bal) return false;
        return bal.on_hand - bal.reserved - bal.safety_stock > 0;
      });

      const coverMedia = [...(product.product_media ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
      )[0];

      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        category: product.category,
        pricePaise: lowestVariant ? lowestVariant.price_paise : null,
        compareAtPaise: lowestVariant?.compare_at_paise ?? null,
        coverStorageKey: coverMedia?.storage_key ?? null,
        coverAlt: coverMedia?.alt_text ?? null,
        hasStock,
        variantCount: activeVariants.length,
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
