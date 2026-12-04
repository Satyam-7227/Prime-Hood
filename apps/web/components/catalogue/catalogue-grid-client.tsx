"use client";

import { useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  CatalogueFiltersSidebar,
  MobileFilterDrawer,
} from "@/components/catalogue/catalogue-filters";
import { CatalogueToolbar } from "@/components/catalogue/catalogue-toolbar";
import { CataloguePagination } from "@/components/catalogue/catalogue-pagination";
import { ProductCard } from "@/components/product/product-card";
import type {
  CatalogueFilterOptions,
  CatalogueFilterState,
  CatalogueProduct,
} from "@/lib/catalogue/types";

interface CatalogueGridClientProps {
  items: CatalogueProduct[];
  totalCount: number;
  page: number;
  totalPages: number;
  pageSize: number;
  options: CatalogueFilterOptions;
  filters: CatalogueFilterState;
  basePath: string;
  preservedParams: Record<string, string | undefined>;
  hasUnfilteredProducts: boolean;
  emptyTitle: string;
  emptyMessage: string;
  emptyActionHref?: string;
  emptyActionLabel?: string;
}

export function CatalogueGridClient({
  items,
  totalCount,
  page,
  totalPages,
  pageSize,
  options,
  filters,
  basePath,
  preservedParams,
  hasUnfilteredProducts,
  emptyTitle,
  emptyMessage,
  emptyActionHref,
  emptyActionLabel,
}: CatalogueGridClientProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const hasFilterOptions =
    options.sizes.length > 0 ||
    options.colours.length > 0 ||
    (options.minPricePaise !== null && options.maxPricePaise !== null);

  if (!hasUnfilteredProducts) {
    return (
      <div className="bg-ph-graphite border border-ph-border rounded-xl p-10 sm:p-14 text-center space-y-4">
        <p className="font-sans text-lg font-semibold text-white">{emptyTitle}</p>
        <p className="text-sm text-ph-muted max-w-md mx-auto leading-relaxed">
          {emptyMessage}
        </p>
        {emptyActionHref && emptyActionLabel && (
          <Link
            href={emptyActionHref}
            className={buttonVariants({ variant: "secondary", size: "md" })}
          >
            {emptyActionLabel}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8 lg:gap-10 items-start">
      {hasFilterOptions && (
        <CatalogueFiltersSidebar options={options} filters={filters} />
      )}

      <div className="flex-1 w-full space-y-6">
        <CatalogueToolbar
          totalCount={totalCount}
          visibleCount={items.length}
          page={page}
          pageSize={pageSize}
          filters={filters}
          hasFilterOptions={hasFilterOptions}
          onOpenMobileFilters={() => setMobileFiltersOpen(true)}
        />

        {items.length === 0 ? (
          <div className="bg-ph-graphite border border-ph-border rounded-xl p-10 sm:p-14 text-center space-y-4">
            <p className="font-sans text-lg font-semibold text-white">
              No pieces match these filters
            </p>
            <p className="text-sm text-ph-muted max-w-md mx-auto">
              Try clearing one or more selected filters to view available pieces.
            </p>
            <Link
              href={
                preservedParams.q
                  ? `${basePath}?q=${encodeURIComponent(preservedParams.q)}`
                  : basePath
              }
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Reset Filters
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
            {items.map((product) => (
              <ProductCard
                key={product.id}
                name={product.name}
                slug={product.slug}
                category={product.category}
                pricePaise={product.pricePaise}
                compareAtPaise={product.compareAtPaise}
                coverStorageKey={product.coverStorageKey}
                coverAlt={product.coverAlt}
                hasStock={product.hasStock}
                variantCount={product.variantCount}
              />
            ))}
          </div>
        )}

        <CataloguePagination
          basePath={basePath}
          page={page}
          totalPages={totalPages}
          preservedParams={preservedParams}
        />
      </div>

      {hasFilterOptions && (
        <MobileFilterDrawer
          open={mobileFiltersOpen}
          onClose={() => setMobileFiltersOpen(false)}
          options={options}
          filters={filters}
        />
      )}
    </div>
  );
}
