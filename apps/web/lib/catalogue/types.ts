export interface RawInventoryBalance {
  on_hand: number;
  reserved: number;
  safety_stock: number;
}

export interface RawProductVariant {
  id: string;
  sku: string;
  size: string | null;
  colour: string | null;
  fit?: string | null;
  price_paise: number;
  compare_at_paise: number | null;
  active: boolean;
  weight_grams?: number | null;
  inventory_balances: RawInventoryBalance | RawInventoryBalance[] | null;
}

export interface RawProductMedia {
  id?: string;
  storage_key: string;
  alt_text: string | null;
  sort_order: number;
  media_type?: string;
  variant_id?: string | null;
}

export interface RawCatalogueProduct {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  brand?: string | null;
  category?: string | null;
  status?: string;
  gst_rate_bps?: number;
  return_policy_ref?: string | null;
  created_at?: string;
  product_variants: RawProductVariant[] | null;
  product_media: RawProductMedia[] | null;
}

export interface NormalizedVariant {
  id: string;
  sku: string;
  size: string;
  colour: string;
  fit: string;
  pricePaise: number;
  compareAtPaise: number | null;
  weightGrams: number | null;
  ats: number;
}

export interface NormalizedMedia {
  id: string;
  storageKey: string;
  altText: string | null;
  sortOrder: number;
  mediaType: string;
  variantId: string | null;
}

export interface CatalogueProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  category: string | null;
  createdAt: string;
  sortOrder: number;
  pricePaise: number | null;
  compareAtPaise: number | null;
  hasStock: boolean;
  variantCount: number;
  variants: NormalizedVariant[];
  sizes: string[];
  colours: string[];
  coverStorageKey: string | null;
  coverAlt: string | null;
  media: NormalizedMedia[];
}

export interface CatalogueCollectionSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageKey: string | null;
  productCount: number;
}

export type SortOption = "featured" | "newest" | "price-asc" | "price-desc";

export interface CatalogueFilterState {
  size?: string;
  colour?: string;
  minPriceRupees?: number;
  maxPriceRupees?: number;
  inStockOnly?: boolean;
  sort?: SortOption;
  page?: number;
}

export interface CatalogueFilterOptions {
  sizes: Array<{ value: string; hasStock: boolean }>;
  colours: Array<{ value: string; hasStock: boolean }>;
  minPricePaise: number | null;
  maxPricePaise: number | null;
}
