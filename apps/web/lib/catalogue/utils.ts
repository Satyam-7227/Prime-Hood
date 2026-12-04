import type {
  CatalogueFilterOptions,
  CatalogueFilterState,
  CatalogueProduct,
  RawInventoryBalance,
  RawProductMedia,
  RawProductVariant,
  SortOption,
} from "./types";

const APPAREL_SIZE_ORDER = [
  "XXS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "2XL",
  "3XL",
  "FREE",
  "ONE SIZE",
];

export const CATALOGUE_PAGE_SIZE = 12;

export function getProductAssetUrl(storageKey?: string | null): string | null {
  if (!storageKey) return null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (
    !supabaseUrl ||
    supabaseUrl.includes("placeholder.supabase.co") ||
    supabaseUrl.includes("your-project.supabase.co")
  ) {
    return null;
  }
  const cleanKey = storageKey.replace(/^\/+/, "");
  return `${supabaseUrl}/storage/v1/object/public/product-assets/${cleanKey}`;
}

export function getVariantAts(
  balances: RawInventoryBalance | RawInventoryBalance[] | null | undefined
): number {
  if (!balances) return 0;
  const rows = Array.isArray(balances) ? balances : [balances];
  return rows.reduce((total, row) => {
    const available = Math.max(0, row.on_hand - row.reserved - row.safety_stock);
    return total + available;
  }, 0);
}

export function sortApparelSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const idxA = APPAREL_SIZE_ORDER.indexOf(a.toUpperCase());
    const idxB = APPAREL_SIZE_ORDER.indexOf(b.toUpperCase());
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });
}

export function normalizeCatalogueProduct(
  raw: {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
    brand?: string | null;
    category?: string | null;
    created_at?: string;
    product_variants?: RawProductVariant[] | null;
    product_media?: RawProductMedia[] | null;
  },
  sortOrder = 0
): CatalogueProduct {
  const activeVariants = (raw.product_variants ?? [])
    .filter((v) => v.active)
    .map((v) => ({
      id: v.id,
      sku: v.sku,
      size: (v.size ?? "").trim(),
      colour: (v.colour ?? "").trim(),
      fit: (v.fit ?? "").trim(),
      pricePaise: v.price_paise,
      compareAtPaise:
        v.compare_at_paise && v.compare_at_paise > v.price_paise
          ? v.compare_at_paise
          : null,
      weightGrams: v.weight_grams ?? null,
      ats: getVariantAts(v.inventory_balances),
    }));

  const lowestVariant =
    activeVariants.length > 0
      ? activeVariants.reduce((min, curr) =>
          curr.pricePaise < min.pricePaise ? curr : min
        )
      : null;

  const hasStock = activeVariants.some((v) => v.ats > 0);
  const sizes = sortApparelSizes(
    Array.from(new Set(activeVariants.map((v) => v.size).filter(Boolean)))
  );
  const colours = Array.from(
    new Set(activeVariants.map((v) => v.colour).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const media = [...(raw.product_media ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((m, idx) => ({
      id: m.id ?? `${raw.id}-media-${idx}`,
      storageKey: m.storage_key,
      altText: m.alt_text,
      sortOrder: m.sort_order,
      mediaType: m.media_type ?? "image",
      variantId: m.variant_id ?? null,
    }));

  const firstImage =
    media.find((m) => m.mediaType === "image") ?? media[0] ?? null;

  return {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    description: raw.description ?? null,
    brand: raw.brand ?? null,
    category: raw.category ?? null,
    createdAt: raw.created_at ?? "",
    sortOrder,
    pricePaise: lowestVariant ? lowestVariant.pricePaise : null,
    compareAtPaise: lowestVariant?.compareAtPaise ?? null,
    hasStock,
    variantCount: activeVariants.length,
    variants: activeVariants,
    sizes,
    colours,
    coverStorageKey: firstImage?.storageKey ?? null,
    coverAlt: firstImage?.altText ?? null,
    media,
  };
}

export function extractFilterOptions(
  products: CatalogueProduct[]
): CatalogueFilterOptions {
  const sizeMap = new Map<string, boolean>();
  const colourMap = new Map<string, boolean>();
  let minPricePaise: number | null = null;
  let maxPricePaise: number | null = null;

  for (const product of products) {
    for (const v of product.variants) {
      if (v.size) {
        sizeMap.set(v.size, (sizeMap.get(v.size) ?? false) || v.ats > 0);
      }
      if (v.colour) {
        colourMap.set(v.colour, (colourMap.get(v.colour) ?? false) || v.ats > 0);
      }
      if (minPricePaise === null || v.pricePaise < minPricePaise) {
        minPricePaise = v.pricePaise;
      }
      if (maxPricePaise === null || v.pricePaise > maxPricePaise) {
        maxPricePaise = v.pricePaise;
      }
    }
  }

  const orderedSizes = sortApparelSizes(Array.from(sizeMap.keys())).map(
    (value) => ({
      value,
      hasStock: sizeMap.get(value) ?? false,
    })
  );

  const orderedColours = Array.from(colourMap.keys())
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({
      value,
      hasStock: colourMap.get(value) ?? false,
    }));

  return {
    sizes: orderedSizes,
    colours: orderedColours,
    minPricePaise,
    maxPricePaise,
  };
}

export function parseSearchFilterParams(params: {
  size?: string;
  colour?: string;
  minPrice?: string;
  maxPrice?: string;
  inStock?: string;
  sort?: string;
  page?: string;
}): CatalogueFilterState {
  const minParsed = params.minPrice ? Number(params.minPrice) : NaN;
  const maxParsed = params.maxPrice ? Number(params.maxPrice) : NaN;
  const pageParsed = params.page ? Number.parseInt(params.page, 10) : 1;

  const validSorts: SortOption[] = [
    "featured",
    "newest",
    "price-asc",
    "price-desc",
  ];
  const sort = validSorts.includes(params.sort as SortOption)
    ? (params.sort as SortOption)
    : "featured";

  return {
    size: params.size?.trim() || undefined,
    colour: params.colour?.trim() || undefined,
    minPriceRupees:
      Number.isFinite(minParsed) && minParsed >= 0 ? minParsed : undefined,
    maxPriceRupees:
      Number.isFinite(maxParsed) && maxParsed >= 0 ? maxParsed : undefined,
    inStockOnly: params.inStock === "1" || params.inStock === "true",
    sort,
    page: Number.isFinite(pageParsed) && pageParsed > 0 ? pageParsed : 1,
  };
}

export function filterAndSortProducts(
  products: CatalogueProduct[],
  filters: CatalogueFilterState,
  pageSize = CATALOGUE_PAGE_SIZE
): {
  items: CatalogueProduct[];
  totalCount: number;
  page: number;
  totalPages: number;
} {
  const minPaise =
    filters.minPriceRupees !== undefined
      ? Math.round(filters.minPriceRupees * 100)
      : null;
  const maxPaise =
    filters.maxPriceRupees !== undefined
      ? Math.round(filters.maxPriceRupees * 100)
      : null;

  const filtered = products.filter((product) => {
    if (filters.inStockOnly && !product.hasStock) {
      return false;
    }

    if (filters.size || filters.colour || minPaise !== null || maxPaise !== null) {
      const hasMatchingVariant = product.variants.some((v) => {
        if (
          filters.size &&
          v.size.toLowerCase() !== filters.size.toLowerCase()
        ) {
          return false;
        }
        if (
          filters.colour &&
          v.colour.toLowerCase() !== filters.colour.toLowerCase()
        ) {
          return false;
        }
        if (filters.inStockOnly && v.ats <= 0) {
          return false;
        }
        if (minPaise !== null && v.pricePaise < minPaise) {
          return false;
        }
        if (maxPaise !== null && v.pricePaise > maxPaise) {
          return false;
        }
        return true;
      });
      if (!hasMatchingVariant) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (filters.sort) {
      case "newest":
        return b.createdAt.localeCompare(a.createdAt);
      case "price-asc": {
        const pa = a.pricePaise ?? Number.MAX_SAFE_INTEGER;
        const pb = b.pricePaise ?? Number.MAX_SAFE_INTEGER;
        return pa - pb;
      }
      case "price-desc": {
        const pa = a.pricePaise ?? -1;
        const pb = b.pricePaise ?? -1;
        return pb - pa;
      }
      case "featured":
      default:
        return a.sortOrder - b.sortOrder;
    }
  });

  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(Math.max(1, filters.page ?? 1), totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: sorted.slice(start, start + pageSize),
    totalCount,
    page: safePage,
    totalPages,
  };
}

export function sanitizeSearchTerm(raw: string): string {
  return raw
    .trim()
    .slice(0, 80)
    .replace(/[%_\\,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
