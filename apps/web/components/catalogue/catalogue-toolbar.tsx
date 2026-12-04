"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { CatalogueFilterState, SortOption } from "@/lib/catalogue/types";

interface CatalogueToolbarProps {
  totalCount: number;
  visibleCount: number;
  page: number;
  pageSize: number;
  filters: CatalogueFilterState;
  hasFilterOptions: boolean;
  onOpenMobileFilters?: () => void;
}

const SORT_LABELS: Array<{ value: SortOption; label: string }> = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest Drops" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
];

export function CatalogueToolbar({
  totalCount,
  visibleCount,
  page,
  pageSize,
  filters,
  hasFilterOptions,
  onOpenMobileFilters,
}: CatalogueToolbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeChips: Array<{ key: string; label: string }> = [];
  if (filters.inStockOnly) {
    activeChips.push({ key: "inStock", label: "In stock only" });
  }
  if (filters.size) {
    activeChips.push({ key: "size", label: `Size: ${filters.size}` });
  }
  if (filters.colour) {
    activeChips.push({ key: "colour", label: `Colour: ${filters.colour}` });
  }
  if (filters.minPriceRupees !== undefined) {
    activeChips.push({ key: "minPrice", label: `Min ₹${filters.minPriceRupees}` });
  }
  if (filters.maxPriceRupees !== undefined) {
    activeChips.push({ key: "maxPrice", label: `Max ₹${filters.maxPriceRupees}` });
  }

  function updateQuery(mutator: (params: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams.toString());
    mutator(next);
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function handleSortChange(value: string) {
    updateQuery((next) => {
      if (!value || value === "featured") {
        next.delete("sort");
      } else {
        next.set("sort", value);
      }
    });
  }

  function handleRemoveFilter(key: string) {
    updateQuery((next) => {
      next.delete(key);
    });
  }

  function handleClearAll() {
    updateQuery((next) => {
      for (const k of ["size", "colour", "minPrice", "maxPrice", "inStock"]) {
        next.delete(k);
      }
    });
  }

  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalCount, startItem + visibleCount - 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-ph-border">
        <div className="flex items-center gap-3">
          {hasFilterOptions && onOpenMobileFilters && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onOpenMobileFilters}
              className="lg:hidden gap-2"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filters</span>
              {activeChips.length > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-semibold text-black">
                  {activeChips.length}
                </span>
              )}
            </Button>
          )}
          <p className="text-xs sm:text-sm text-ph-muted">
            {totalCount === 0
              ? "0 pieces"
              : totalCount <= pageSize
                ? `${totalCount} ${totalCount === 1 ? "piece" : "pieces"}`
                : `Showing ${startItem}–${endItem} of ${totalCount} pieces`}
          </p>
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          <label
            htmlFor="catalogue-sort"
            className="text-xs uppercase tracking-[0.12em] text-ph-subtle"
          >
            Sort
          </label>
          <select
            id="catalogue-sort"
            value={filters.sort ?? "featured"}
            onChange={(e) => handleSortChange(e.target.value)}
            className="h-9 rounded border border-ph-border bg-ph-surface px-3 text-xs sm:text-sm text-white focus:border-white focus:outline-none"
          >
            {SORT_LABELS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => handleRemoveFilter(chip.key)}
              className="inline-flex items-center gap-1.5 rounded border border-ph-border bg-ph-surface px-2.5 py-1 text-xs text-ph-muted hover:border-zinc-500 hover:text-white transition-colors cursor-pointer"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={handleClearAll}
            className="text-xs text-ph-subtle hover:text-white underline underline-offset-4 ml-1 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
