import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductCard, type ProductCardProps } from "@/components/product/product-card";

export interface LatestProductItem extends ProductCardProps {
  id: string;
}

export function LatestProducts({
  products,
}: {
  products: LatestProductItem[];
}) {
  return (
    <section
      aria-labelledby="latest-products-heading"
      className="py-16 sm:py-20 bg-ph-black"
    >
      <div className="container-ph space-y-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
              Latest Release
            </p>
            <h2
              id="latest-products-heading"
              className="font-sans text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-[-0.025em] text-white"
            >
              New Arrivals
            </h2>
          </div>

          <Link
            href="/collections"
            className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-ph-muted hover:text-white transition-colors self-start sm:self-auto"
          >
            <span>Browse Full Catalogue</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Product Grid or Honest Empty State */}
        {products.length === 0 ? (
          <div className="bg-ph-graphite border border-ph-border rounded-xl p-10 sm:p-14 text-center space-y-2.5">
            <p className="font-sans text-base sm:text-lg font-semibold tracking-[-0.01em] text-white">
              New drops dropping soon
            </p>
            <p className="text-sm text-ph-muted max-w-md mx-auto leading-relaxed">
              Live products from the catalogue will appear here once published.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                name={product.name}
                slug={product.slug}
                pricePaise={product.pricePaise}
                compareAtPaise={product.compareAtPaise}
                coverStorageKey={product.coverStorageKey}
                coverAlt={product.coverAlt}
                hasStock={product.hasStock}
                variantCount={product.variantCount}
                category={product.category}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
