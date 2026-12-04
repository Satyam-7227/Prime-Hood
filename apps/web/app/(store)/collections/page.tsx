import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer";
import { Badge } from "@/components/ui/badge";
import { BrandWordmark } from "@/components/ui/brand-wordmark";
import {
  getActiveCollectionsWithCounts,
  getAllActiveProducts,
} from "@/lib/catalogue/queries";
import {
  getProductAssetUrl,
  parseSearchFilterParams,
} from "@/lib/catalogue/utils";

export const metadata: Metadata = {
  title: "Collections",
  description: "Browse curated PRIME.HOOD apparel collections and active drops.",
};

export const revalidate = 60;

interface Props {
  searchParams: Promise<{
    size?: string;
    colour?: string;
    minPrice?: string;
    maxPrice?: string;
    inStock?: string;
    sort?: string;
    page?: string;
  }>;
}

export default async function CollectionsPage({ searchParams }: Props) {
  const rawParams = await searchParams;
  const filters = parseSearchFilterParams(rawParams);

  const [collections, allProducts] = await Promise.all([
    getActiveCollectionsWithCounts(),
    getAllActiveProducts(),
  ]);

  return (
    <div className="bg-ph-black text-ph-text">
      {/* Header */}
      <section className="border-b border-ph-border bg-ph-black">
        <div className="container-ph py-12 sm:py-16 space-y-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
            Curated Series
          </p>
          <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-[-0.025em] text-white">
            Collections{" "}
            <span className="font-serif italic font-normal text-[1.08em] text-ph-bone">
              &amp; All Drops
            </span>
          </h1>
          <p className="text-sm sm:text-base text-ph-muted max-w-xl leading-relaxed">
            Explore active PRIME.HOOD series or filter all published garments by size,
            colour, and price.
          </p>
        </div>
      </section>

      {/* Curated Collections Grid */}
      <section
        aria-labelledby="curated-collections-heading"
        className="border-b border-ph-border bg-ph-black"
      >
        <div className="container-ph py-12 sm:py-16 space-y-8">
          <div className="flex items-baseline justify-between">
            <h2
              id="curated-collections-heading"
              className="font-sans text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-white"
            >
              Series
            </h2>
            <span className="text-xs text-ph-subtle">
              {collections.length}{" "}
              {collections.length === 1 ? "collection" : "collections"}
            </span>
          </div>

          {collections.length === 0 ? (
            <div className="bg-ph-graphite border border-ph-border rounded-xl p-10 sm:p-12 text-center space-y-2.5">
              <p className="font-sans text-base sm:text-lg font-semibold text-white">
                Collections dropping soon
              </p>
              <p className="text-sm text-ph-muted max-w-md mx-auto leading-relaxed">
                Active collections published in the catalogue will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {collections.map((col) => {
                const imageUrl = getProductAssetUrl(col.imageKey);

                return (
                  <Link
                    key={col.id}
                    href={`/collections/${col.slug}`}
                    className="group block bg-ph-surface border border-ph-border rounded-xl overflow-hidden hover:border-zinc-700 hover:bg-ph-graphite transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white"
                  >
                    <div className="aspect-[4/3] bg-ph-graphite relative overflow-hidden border-b border-ph-border">
                      {imageUrl ? (
                        <Image
                          src={imageUrl}
                          alt={col.name}
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-ph-surface to-ph-black gap-2">
                          <BrandWordmark size="sm" className="opacity-70" />
                          <span className="text-[11px] uppercase tracking-[0.14em] text-ph-subtle">
                            Cover imagery pending
                          </span>
                        </div>
                      )}
                      <div className="absolute top-3 left-3">
                        <Badge variant="default" size="sm">
                          {col.productCount}{" "}
                          {col.productCount === 1 ? "piece" : "pieces"}
                        </Badge>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-sans text-lg font-semibold tracking-[-0.01em] text-white group-hover:text-ph-bone transition-colors">
                          {col.name}
                        </h3>
                        <ArrowRight
                          className="h-4 w-4 text-ph-subtle group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      {col.description && (
                        <p className="text-sm text-ph-muted line-clamp-2 leading-relaxed">
                          {col.description}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* All Active Catalogue Products with Filter & Sort */}
      <section aria-labelledby="all-pieces-heading" className="bg-ph-black">
        <div className="container-ph py-12 sm:py-16 space-y-8">
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
              Full Catalogue
            </p>
            <h2
              id="all-pieces-heading"
              className="font-sans text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-white"
            >
              All Published Pieces
            </h2>
          </div>

          <CatalogueExplorer
            products={allProducts}
            filters={filters}
            basePath="/collections"
            emptyTitle="New drops dropping soon"
            emptyMessage="Active apparel pieces from the PRIME.HOOD catalogue will appear here once published."
            emptyActionHref="/"
            emptyActionLabel="Back to Home"
          />
        </div>
      </section>
    </div>
  );
}
