"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import type {
  CatalogueFilterOptions,
  CatalogueFilterState,
} from "@/lib/catalogue/types";
import { cn, formatINR } from "@/lib/utils";

interface FilterPanelProps {
  options: CatalogueFilterOptions;
  filters: CatalogueFilterState;
  onAfterApply?: () => void;
}

function FilterControls({ options, filters, onAfterApply }: FilterPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [minInput, setMinInput] = useState(
    filters.minPriceRupees !== undefined ? String(filters.minPriceRupees) : ""
  );
  const [maxInput, setMaxInput] = useState(
    filters.maxPriceRupees !== undefined ? String(filters.maxPriceRupees) : ""
  );

  function pushParams(mutator: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams.toString());
    mutator(next);
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    onAfterApply?.();
  }

  function toggleFilter(key: "size" | "colour", value: string) {
    pushParams((next) => {
      const current = next.get(key);
      if (current && current.toLowerCase() === value.toLowerCase()) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });
  }

  function toggleInStock() {
    pushParams((next) => {
      if (next.get("inStock") === "1") {
        next.delete("inStock");
      } else {
        next.set("inStock", "1");
      }
    });
  }

  function applyPriceRange(e: React.FormEvent) {
    e.preventDefault();
    pushParams((next) => {
      const minVal = minInput.trim();
      const maxVal = maxInput.trim();
      if (minVal && Number.isFinite(Number(minVal)) && Number(minVal) >= 0) {
        next.set("minPrice", minVal);
      } else {
        next.delete("minPrice");
      }
      if (maxVal && Number.isFinite(Number(maxVal)) && Number(maxVal) >= 0) {
        next.set("maxPrice", maxVal);
      } else {
        next.delete("maxPrice");
      }
    });
  }

  function resetAll() {
    setMinInput("");
    setMaxInput("");
    pushParams((next) => {
      for (const k of ["size", "colour", "minPrice", "maxPrice", "inStock"]) {
        next.delete(k);
      }
    });
  }

  const hasAnyActive =
    Boolean(filters.size) ||
    Boolean(filters.colour) ||
    Boolean(filters.inStockOnly) ||
    filters.minPriceRupees !== undefined ||
    filters.maxPriceRupees !== undefined;

  return (
    <div className="space-y-6">
      {/* Availability */}
      <div className="space-y-3 pb-5 border-b border-ph-border">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
          Availability
        </p>
        <label className="flex items-center gap-2.5 text-sm text-ph-muted hover:text-white cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(filters.inStockOnly)}
            onChange={toggleInStock}
            className="h-4 w-4 rounded border-ph-border bg-ph-surface accent-white cursor-pointer"
          />
          <span>In stock only</span>
        </label>
      </div>

      {/* Size Filter */}
      {options.sizes.length > 0 && (
        <div className="space-y-3 pb-5 border-b border-ph-border">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
            Size
          </p>
          <div className="flex flex-wrap gap-2">
            {options.sizes.map((item) => {
              const selected =
                filters.size?.toLowerCase() === item.value.toLowerCase();
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleFilter("size", item.value)}
                  className={cn(
                    "min-w-11 px-3 py-1.5 rounded border text-xs font-medium transition-colors cursor-pointer",
                    selected
                      ? "border-white bg-white text-black"
                      : item.hasStock
                        ? "border-ph-border bg-ph-surface text-ph-muted hover:border-zinc-500 hover:text-white"
                        : "border-ph-border/60 bg-ph-graphite text-ph-subtle hover:border-zinc-700"
                  )}
                >
                  {item.value}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Colour Filter */}
      {options.colours.length > 0 && (
        <div className="space-y-3 pb-5 border-b border-ph-border">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
            Colour
          </p>
          <div className="flex flex-wrap gap-2">
            {options.colours.map((item) => {
              const selected =
                filters.colour?.toLowerCase() === item.value.toLowerCase();
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleFilter("colour", item.value)}
                  className={cn(
                    "px-3 py-1.5 rounded border text-xs font-medium transition-colors cursor-pointer",
                    selected
                      ? "border-white bg-white text-black"
                      : "border-ph-border bg-ph-surface text-ph-muted hover:border-zinc-500 hover:text-white"
                  )}
                >
                  {item.value}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price Range */}
      {options.minPricePaise !== null && options.maxPricePaise !== null && (
        <form
          onSubmit={applyPriceRange}
          className="space-y-3 pb-5 border-b border-ph-border"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
              Price Range
            </p>
            <span className="text-[11px] text-ph-subtle">
              {formatINR(options.minPricePaise)} – {formatINR(options.maxPricePaise)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-min-price" className="sr-only">
                Minimum price in rupees
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={minInput}
                onChange={(e) => setMinInput(e.target.value)}
                placeholder={`Min ₹${Math.floor(options.minPricePaise / 100)}`}
                className="w-full h-9 rounded border border-ph-border bg-ph-surface px-2.5 text-xs text-white placeholder:text-ph-subtle focus:border-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className="sr-only">
                Maximum price in rupees
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={maxInput}
                onChange={(e) => setMaxInput(e.target.value)}
                placeholder={`Max ₹${Math.ceil(options.maxPricePaise / 100)}`}
                className="w-full h-9 rounded border border-ph-border bg-ph-surface px-2.5 text-xs text-white placeholder:text-ph-subtle focus:border-white focus:outline-none"
              />
            </div>
          </div>

          <Button type="submit" variant="secondary" size="sm" className="w-full">
            Apply Price
          </Button>
        </form>
      )}

      {hasAnyActive && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={resetAll}
          className="w-full"
        >
          Reset Filters
        </Button>
      )}
    </div>
  );
}

export function CatalogueFiltersSidebar({
  options,
  filters,
}: {
  options: CatalogueFilterOptions;
  filters: CatalogueFilterState;
}) {
  const filterKey = `${filters.minPriceRupees ?? ""}-${filters.maxPriceRupees ?? ""}`;
  return (
    <aside aria-label="Catalogue filters" className="hidden lg:block w-60 shrink-0">
      <div className="sticky top-24 bg-ph-graphite border border-ph-border rounded-xl p-5">
        <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-white mb-5">
          Filter By
        </h2>
        <FilterControls key={filterKey} options={options} filters={filters} />
      </div>
    </aside>
  );
}

export function MobileFilterDrawer({
  open,
  onClose,
  options,
  filters,
}: {
  open: boolean;
  onClose: () => void;
  options: CatalogueFilterOptions;
  filters: CatalogueFilterState;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    closeRef.current?.focus();
    const rafId = window.requestAnimationFrame(() => closeRef.current?.focus());

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !drawerRef.current) return;
      const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <div className="lg:hidden">
      {/* Backdrop */}
      <div
        aria-hidden={!open}
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-50 bg-black/75 backdrop-blur-xs transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
      />

      {/* Drawer */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Catalogue filters"
        aria-hidden={!open}
        className={cn(
          "fixed inset-y-0 right-0 z-60 w-[min(22rem,88vw)] bg-ph-graphite border-l border-ph-border flex flex-col transition-transform duration-300 ease-out",
          open
            ? "translate-x-0 visible pointer-events-auto"
            : "translate-x-full invisible pointer-events-none"
        )}
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-ph-border">
          <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-white">
            Filters
          </h2>
          <IconButton
            ref={closeRef}
            type="button"
            variant="ghost"
            size="md"
            aria-label="Close filters"
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </IconButton>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <FilterControls
            key={`${filters.minPriceRupees ?? ""}-${filters.maxPriceRupees ?? ""}`}
            options={options}
            filters={filters}
            onAfterApply={onClose}
          />
        </div>
      </div>
    </div>
  );
}
