import Link from "next/link";
import type { Metadata } from "next";
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer";
import { SearchBar } from "@/components/catalogue/search-bar";
import { buttonVariants } from "@/components/ui/button";
import { searchCatalogueProducts } from "@/lib/catalogue/queries";
import {
  parseSearchFilterParams,
  sanitizeSearchTerm,
} from "@/lib/catalogue/utils";

export const metadata: Metadata = {
  title: "Search",
  description: "Search PRIME.HOOD drops, garments, and SKUs.",
};

interface Props {
  searchParams: Promise<{
    q?: string;
    size?: string;
    colour?: string;
    minPrice?: string;
    maxPrice?: string;
    inStock?: string;
    sort?: string;
    page?: string;
  }>;
}

export default async function SearchPage({ searchParams }: Props) {
  const rawParams = await searchParams;
  const rawQuery = rawParams.q ?? "";
  const sanitized = sanitizeSearchTerm(rawQuery);
  const filters = parseSearchFilterParams(rawParams);

  const products = sanitized ? await searchCatalogueProducts(sanitized) : [];

  return (
    <div className="bg-ph-black text-ph-text">
      <section className="border-b border-ph-border bg-ph-black">
        <div className="container-ph py-12 sm:py-16 space-y-6">
          <div className="space-y-2">
            <Link
              href="/collections"
              className="text-xs uppercase tracking-[0.14em] text-ph-subtle hover:text-white transition-colors"
            >
              ← Browse Collections
            </Link>
            <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-[-0.025em] text-white pt-1">
              Search{" "}
              <span className="font-serif italic font-normal text-[1.08em] text-ph-bone">
                Catalogue
              </span>
            </h1>
            <p className="text-sm text-ph-muted max-w-xl">
              Find pieces by garment name, description, category, or SKU.
            </p>
          </div>

          <div className="max-w-2xl">
            <SearchBar key={rawQuery} initialQuery={rawQuery} />
          </div>
        </div>
      </section>

      <section className="container-ph py-12 sm:py-16">
        {!sanitized ? (
          <div className="bg-ph-graphite border border-ph-border rounded-xl p-10 sm:p-14 text-center space-y-4">
            <p className="font-sans text-base sm:text-lg font-semibold text-white">
              Enter a keyword or SKU above
            </p>
            <p className="text-sm text-ph-muted max-w-md mx-auto">
              Search across active PRIME.HOOD drops, silhouettes, and variant SKUs.
            </p>
            <Link
              href="/collections"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              View All Collections
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-sm text-ph-muted">
              Search results for{" "}
              <span className="font-semibold text-white">
                &ldquo;{rawQuery.trim()}&rdquo;
              </span>
            </p>

            <CatalogueExplorer
              products={products}
              filters={filters}
              basePath="/search"
              extraQueryParams={{ q: rawQuery.trim() }}
              emptyTitle={`No pieces found for "${rawQuery.trim()}"`}
              emptyMessage="Try checking your spelling, searching by another keyword or SKU, or browsing all collections."
              emptyActionHref="/search"
              emptyActionLabel="Clear Search"
            />
          </div>
        )}
      </section>
    </div>
  );
}
