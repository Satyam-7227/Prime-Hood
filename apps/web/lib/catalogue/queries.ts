import { createPublicClient } from "@/lib/supabase/public";
import type {
  CatalogueCollectionSummary,
  CatalogueProduct,
} from "./types";
import { normalizeCatalogueProduct, sanitizeSearchTerm } from "./utils";

const PRODUCT_CARD_SELECT = `
  id, name, slug, description, brand, category, status, created_at,
  product_variants (
    id, sku, size, colour, fit, price_paise, compare_at_paise, active, weight_grams,
    inventory_balances ( on_hand, reserved, safety_stock )
  ),
  product_media ( id, storage_key, alt_text, sort_order, media_type, variant_id )
`;

export async function getActiveCollectionsWithCounts(): Promise<
  CatalogueCollectionSummary[]
> {
  const db = createPublicClient();
  if (!db) return [];

  const { data: collections } = await db
    .from("collections")
    .select(
      `
      id, name, slug, description, image_key, sort_order,
      product_collections (
        products ( id, status )
      )
    `
    )
    .eq("status", "active")
    .order("sort_order");

  if (!collections) return [];

  return collections.map((col) => {
    const activeLinks = (col.product_collections ?? []).filter((pc) => {
      const prod = Array.isArray(pc.products) ? pc.products[0] : pc.products;
      return prod?.status === "active";
    });

    return {
      id: col.id,
      name: col.name,
      slug: col.slug,
      description: col.description ?? null,
      imageKey: col.image_key ?? null,
      productCount: activeLinks.length,
    };
  });
}

export async function getAllActiveProducts(): Promise<CatalogueProduct[]> {
  const db = createPublicClient();
  if (!db) return [];

  const { data } = await db
    .from("products")
    .select(PRODUCT_CARD_SELECT)
    .eq("status", "active")
    .order("created_at", { ascending: false });

  if (!data) return [];

  return data.map((product, index) => normalizeCatalogueProduct(product, index));
}

export async function getCollectionDetailBySlug(slug: string): Promise<{
  collection: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageKey: string | null;
  };
  products: CatalogueProduct[];
} | null> {
  const db = createPublicClient();
  if (!db) return null;

  const { data: collection } = await db
    .from("collections")
    .select("id, name, slug, description, image_key")
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (!collection) return null;

  const { data: productCollections } = await db
    .from("product_collections")
    .select(
      `
      sort_order,
      products (
        ${PRODUCT_CARD_SELECT}
      )
    `
    )
    .eq("collection_id", collection.id)
    .order("sort_order");

  const products = (productCollections ?? [])
    .map((pc) => ({
      sortOrder: pc.sort_order ?? 0,
      product: Array.isArray(pc.products) ? pc.products[0] : pc.products,
    }))
    .filter(
      (entry): entry is { sortOrder: number; product: NonNullable<typeof entry.product> } =>
        Boolean(entry.product) && entry.product.status === "active"
    )
    .map((entry) => normalizeCatalogueProduct(entry.product, entry.sortOrder));

  return {
    collection: {
      id: collection.id,
      name: collection.name,
      slug: collection.slug,
      description: collection.description ?? null,
      imageKey: collection.image_key ?? null,
    },
    products,
  };
}

export interface ProductDetailData {
  product: CatalogueProduct;
  gstRateBps: number;
  returnPolicyRef: string | null;
  collections: Array<{ id: string; name: string; slug: string }>;
  relatedProducts: CatalogueProduct[];
}

export async function getProductDetailBySlug(
  slug: string
): Promise<ProductDetailData | null> {
  const db = createPublicClient();
  if (!db) return null;

  const { data: rawProduct } = await db
    .from("products")
    .select(
      `
      id, name, slug, description, brand, category, tax_category, gst_rate_bps, return_policy_ref, created_at,
      product_variants (
        id, sku, size, colour, fit, price_paise, compare_at_paise, active, weight_grams,
        inventory_balances ( on_hand, reserved, safety_stock )
      ),
      product_media ( id, storage_key, alt_text, sort_order, media_type, variant_id ),
      product_collections (
        collections ( id, name, slug, status )
      )
    `
    )
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (!rawProduct) return null;

  const product = normalizeCatalogueProduct(rawProduct, 0);

  const collections = (rawProduct.product_collections ?? [])
    .map((pc) => (Array.isArray(pc.collections) ? pc.collections[0] : pc.collections))
    .filter(
      (c): c is { id: string; name: string; slug: string; status: "active" | "draft" | "archived" } =>
        Boolean(c) && c.status === "active"
    )
    .map(({ id, name, slug: colSlug }) => ({ id, name, slug: colSlug }));

  const relatedProducts = await getRelatedProducts({
    productId: product.id,
    collectionIds: collections.map((c) => c.id),
    category: product.category,
  });

  return {
    product,
    gstRateBps: rawProduct.gst_rate_bps,
    returnPolicyRef: rawProduct.return_policy_ref ?? null,
    collections,
    relatedProducts,
  };
}

async function getRelatedProducts(params: {
  productId: string;
  collectionIds: string[];
  category: string | null;
}): Promise<CatalogueProduct[]> {
  const db = createPublicClient();
  if (!db) return [];

  const collected = new Map<string, CatalogueProduct>();

  if (params.collectionIds.length > 0) {
    const { data: siblings } = await db
      .from("product_collections")
      .select(
        `
        sort_order,
        products (
          ${PRODUCT_CARD_SELECT}
        )
      `
      )
      .in("collection_id", params.collectionIds)
      .neq("product_id", params.productId)
      .order("sort_order")
      .limit(8);

    for (const row of siblings ?? []) {
      const prod = Array.isArray(row.products) ? row.products[0] : row.products;
      if (prod && prod.status === "active" && !collected.has(prod.id)) {
        collected.set(
          prod.id,
          normalizeCatalogueProduct(prod, row.sort_order ?? 0)
        );
      }
      if (collected.size >= 4) break;
    }
  }

  if (collected.size < 4 && params.category) {
    const { data: sameCategory } = await db
      .from("products")
      .select(PRODUCT_CARD_SELECT)
      .eq("status", "active")
      .eq("category", params.category)
      .neq("id", params.productId)
      .order("created_at", { ascending: false })
      .limit(4);

    for (const prod of sameCategory ?? []) {
      if (!collected.has(prod.id)) {
        collected.set(prod.id, normalizeCatalogueProduct(prod, collected.size));
      }
      if (collected.size >= 4) break;
    }
  }

  return Array.from(collected.values()).slice(0, 4);
}

export async function searchCatalogueProducts(
  rawQuery: string
): Promise<CatalogueProduct[]> {
  const term = sanitizeSearchTerm(rawQuery);
  if (!term) return [];

  const db = createPublicClient();
  if (!db) return [];

  const pattern = `%${term}%`;

  const [{ data: directProducts }, { data: matchingVariants }] = await Promise.all([
    db
      .from("products")
      .select(PRODUCT_CARD_SELECT)
      .eq("status", "active")
      .or(
        `name.ilike.${pattern},description.ilike.${pattern},brand.ilike.${pattern},category.ilike.${pattern}`
      )
      .order("created_at", { ascending: false })
      .limit(48),
    db
      .from("product_variants")
      .select("product_id")
      .eq("active", true)
      .ilike("sku", pattern)
      .limit(24),
  ]);

  const byId = new Map<string, CatalogueProduct>();
  let orderIndex = 0;

  for (const prod of directProducts ?? []) {
    byId.set(prod.id, normalizeCatalogueProduct(prod, orderIndex++));
  }

  const missingProductIds = Array.from(
    new Set(
      (matchingVariants ?? [])
        .map((v) => v.product_id)
        .filter((id) => !byId.has(id))
    )
  );

  if (missingProductIds.length > 0) {
    const { data: skuProducts } = await db
      .from("products")
      .select(PRODUCT_CARD_SELECT)
      .eq("status", "active")
      .in("id", missingProductIds);

    for (const prod of skuProducts ?? []) {
      if (!byId.has(prod.id)) {
        byId.set(prod.id, normalizeCatalogueProduct(prod, orderIndex++));
      }
    }
  }

  return Array.from(byId.values());
}
