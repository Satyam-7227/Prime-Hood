import { Suspense } from "react";
import { CatalogueGridClient } from "@/components/catalogue/catalogue-grid-client";
import type {
  CatalogueFilterState,
  CatalogueProduct,
} from "@/lib/catalogue/types";
import {
  CATALOGUE_PAGE_SIZE,
  extractFilterOptions,
  filterAndSortProducts,
} from "@/lib/catalogue/utils";

interface CatalogueExplorerProps {
  products: CatalogueProduct[];
  filters: CatalogueFilterState;
  basePath: string;
  extraQueryParams?: Record<string, string | undefined>;
  emptyTitle: string;
  emptyMessage: string;
  emptyActionHref?: string;
  emptyActionLabel?: string;
}

export function CatalogueExplorer({
  products,
  filters,
  basePath,
  extraQueryParams,
  emptyTitle,
  emptyMessage,
  emptyActionHref,
  emptyActionLabel,
}: CatalogueExplorerProps) {
  const options = extractFilterOptions(products);
  const { items, totalCount, page, totalPages } = filterAndSortProducts(
    products,
    filters,
    CATALOGUE_PAGE_SIZE
  );

  const preservedParams: Record<string, string | undefined> = {
    ...extraQueryParams,
    size: filters.size,
    colour: filters.colour,
    minPrice:
      filters.minPriceRupees !== undefined
        ? String(filters.minPriceRupees)
        : undefined,
    maxPrice:
      filters.maxPriceRupees !== undefined
        ? String(filters.maxPriceRupees)
        : undefined,
    inStock: filters.inStockOnly ? "1" : undefined,
    sort: filters.sort && filters.sort !== "featured" ? filters.sort : undefined,
  };

  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-ph-subtle">
          Loading catalogue…
        </div>
      }
    >
      <CatalogueGridClient
        items={items}
        totalCount={totalCount}
        page={page}
        totalPages={totalPages}
        pageSize={CATALOGUE_PAGE_SIZE}
        options={options}
        filters={filters}
        basePath={basePath}
        preservedParams={preservedParams}
        hasUnfilteredProducts={products.length > 0}
        emptyTitle={emptyTitle}
        emptyMessage={emptyMessage}
        emptyActionHref={emptyActionHref}
        emptyActionLabel={emptyActionLabel}
      />
    </Suspense>
  );
}
