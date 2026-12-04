import { describe, it, expect, afterEach, vi } from "vitest";
import {
  extractFilterOptions,
  filterAndSortProducts,
  getProductAssetUrl,
  getVariantAts,
  normalizeCatalogueProduct,
  parseSearchFilterParams,
  sanitizeSearchTerm,
} from "@/lib/catalogue/utils";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getVariantAts", () => {
  it("calculates available-to-sell safely across single and multiple locations", () => {
    expect(getVariantAts(null)).toBe(0);
    expect(
      getVariantAts({ on_hand: 20, reserved: 4, safety_stock: 2 })
    ).toBe(14);
    expect(
      getVariantAts([
        { on_hand: 10, reserved: 8, safety_stock: 5 }, // clamps to 0
        { on_hand: 12, reserved: 2, safety_stock: 2 }, // 8
      ])
    ).toBe(8);
  });
});

describe("getProductAssetUrl", () => {
  it("returns null for empty key or placeholder Supabase URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://placeholder.supabase.co");
    expect(getProductAssetUrl("products/tee.jpg")).toBeNull();

    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    expect(getProductAssetUrl(null)).toBeNull();
    expect(getProductAssetUrl("/products/tee.jpg")).toBe(
      "https://example.supabase.co/storage/v1/object/public/product-assets/products/tee.jpg"
    );
  });
});

describe("normalizeCatalogueProduct", () => {
  it("filters inactive variants, invalid compare-at prices, and computes real ATS & cover", () => {
    const product = normalizeCatalogueProduct(
      {
        id: "p1",
        name: "Prime Tee",
        slug: "prime-tee",
        created_at: "2026-11-01T00:00:00Z",
        product_variants: [
          {
            id: "v1",
            sku: "PT-S-BLK",
            size: "L",
            colour: "Black",
            price_paise: 149900,
            compare_at_paise: 149900, // equal price -> NOT valid discount
            active: true,
            inventory_balances: { on_hand: 5, reserved: 5, safety_stock: 0 },
          },
          {
            id: "v2",
            sku: "PT-S-BLK-2",
            size: "S",
            colour: "Black",
            price_paise: 119900,
            compare_at_paise: 159900, // higher compare-at -> valid
            active: true,
            inventory_balances: { on_hand: 10, reserved: 2, safety_stock: 1 },
          },
          {
            id: "v3",
            sku: "PT-XS-INACTIVE",
            size: "XS",
            colour: "White",
            price_paise: 99900,
            compare_at_paise: null,
            active: false, // inactive must be excluded
            inventory_balances: { on_hand: 50, reserved: 0, safety_stock: 0 },
          },
        ],
        product_media: [
          { storage_key: "b.jpg", alt_text: "Back", sort_order: 2, media_type: "image" },
          { storage_key: "a.jpg", alt_text: "Front", sort_order: 1, media_type: "image" },
        ],
      },
      3
    );

    expect(product.variantCount).toBe(2);
    expect(product.pricePaise).toBe(119900);
    expect(product.compareAtPaise).toBe(159900);
    expect(product.hasStock).toBe(true);
    expect(product.sizes).toEqual(["S", "L"]); // canonical order, excluding inactive XS
    expect(product.colours).toEqual(["Black"]);
    expect(product.coverStorageKey).toBe("a.jpg");
    expect(product.sortOrder).toBe(3);
  });
});

describe("extractFilterOptions & filterAndSortProducts", () => {
  const sampleProducts = [
    normalizeCatalogueProduct(
      {
        id: "p1",
        name: "Oversized Tee",
        slug: "oversized-tee",
        created_at: "2026-11-01T00:00:00Z",
        product_variants: [
          {
            id: "v1",
            sku: "TEE-M",
            size: "M",
            colour: "Black",
            price_paise: 99900,
            compare_at_paise: null,
            active: true,
            inventory_balances: { on_hand: 10, reserved: 0, safety_stock: 0 },
          },
        ],
        product_media: [],
      },
      1
    ),
    normalizeCatalogueProduct(
      {
        id: "p2",
        name: "Heavyweight Hoodie",
        slug: "heavyweight-hoodie",
        created_at: "2026-11-10T00:00:00Z",
        product_variants: [
          {
            id: "v2",
            sku: "HD-XL",
            size: "XL",
            colour: "Bone",
            price_paise: 299900,
            compare_at_paise: null,
            active: true,
            inventory_balances: { on_hand: 0, reserved: 0, safety_stock: 0 },
          },
        ],
        product_media: [],
      },
      0
    ),
  ];

  it("extracts real sizes, colours, and min/max price range", () => {
    const options = extractFilterOptions(sampleProducts);
    expect(options.sizes).toEqual([
      { value: "M", hasStock: true },
      { value: "XL", hasStock: false },
    ]);
    expect(options.colours).toEqual([
      { value: "Black", hasStock: true },
      { value: "Bone", hasStock: false },
    ]);
    expect(options.minPricePaise).toBe(99900);
    expect(options.maxPricePaise).toBe(299900);
  });

  it("filters by size, colour, stock, price range, and sorts accurately", () => {
    expect(
      filterAndSortProducts(sampleProducts, { inStockOnly: true }).items.map(
        (p) => p.slug
      )
    ).toEqual(["oversized-tee"]);

    expect(
      filterAndSortProducts(sampleProducts, {
        minPriceRupees: 1500,
        maxPriceRupees: 3500,
      }).items.map((p) => p.slug)
    ).toEqual(["heavyweight-hoodie"]);

    expect(
      filterAndSortProducts(sampleProducts, { sort: "price-desc" }).items.map(
        (p) => p.slug
      )
    ).toEqual(["heavyweight-hoodie", "oversized-tee"]);

    expect(
      filterAndSortProducts(sampleProducts, { sort: "newest" }).items.map(
        (p) => p.slug
      )
    ).toEqual(["heavyweight-hoodie", "oversized-tee"]);
  });

  it("paginates cleanly across multiple pages", () => {
    const resPage1 = filterAndSortProducts(sampleProducts, { page: 1 }, 1);
    const resPage2 = filterAndSortProducts(sampleProducts, { page: 2 }, 1);

    expect(resPage1.totalCount).toBe(2);
    expect(resPage1.totalPages).toBe(2);
    expect(resPage1.items.map((p) => p.slug)).toEqual(["heavyweight-hoodie"]);
    expect(resPage2.items.map((p) => p.slug)).toEqual(["oversized-tee"]);
  });
});

describe("parseSearchFilterParams & sanitizeSearchTerm", () => {
  it("parses valid URL filter params safely", () => {
    expect(
      parseSearchFilterParams({
        size: " L ",
        colour: "Black",
        minPrice: "500",
        maxPrice: "-10",
        inStock: "1",
        sort: "price-asc",
        page: "2",
      })
    ).toEqual({
      size: "L",
      colour: "Black",
      minPriceRupees: 500,
      maxPriceRupees: undefined,
      inStockOnly: true,
      sort: "price-asc",
      page: 2,
    });
  });

  it("strips PostgREST operator characters from search queries", () => {
    expect(sanitizeSearchTerm("  hoodie,%_(test)  ")).toBe("hoodie test");
    expect(sanitizeSearchTerm("")).toBe("");
  });
});
