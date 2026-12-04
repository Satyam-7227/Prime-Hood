import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createPublicClient } from "@/lib/supabase/public";
import { getProductDetailBySlug } from "@/lib/catalogue/queries";
import { ProductDetailInteractive } from "@/components/product/product-detail-interactive";
import { ProductCard } from "@/components/product/product-card";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const db = createPublicClient();
  if (!db) return { title: "Product" };

  const { data: product } = await db
    .from("products")
    .select("name, description, seo")
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (!product) return { title: "Not Found" };
  const seo = product.seo as Record<string, string> | null;
  return {
    title: seo?.title ?? product.name,
    description: seo?.description ?? product.description ?? undefined,
  };
}

export const revalidate = 30;

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const detail = await getProductDetailBySlug(slug);

  if (!detail) notFound();

  const { product, gstRateBps, returnPolicyRef, collections, relatedProducts } =
    detail;
  const primaryCollection = collections[0] ?? null;

  return (
    <div className="bg-ph-black text-ph-text">
      <div className="container-ph py-8 sm:py-12 space-y-14 sm:space-y-20">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs text-ph-subtle"
        >
          <Link href="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href="/collections"
            className="hover:text-white transition-colors"
          >
            Collections
          </Link>
          {primaryCollection && (
            <>
              <span aria-hidden="true">/</span>
              <Link
                href={`/collections/${primaryCollection.slug}`}
                className="hover:text-white transition-colors"
              >
                {primaryCollection.name}
              </Link>
            </>
          )}
          <span aria-hidden="true">/</span>
          <span className="text-ph-muted truncate">{product.name}</span>
        </nav>

        {/* Interactive Product Detail View */}
        <ProductDetailInteractive
          product={product}
          gstRateBps={gstRateBps}
          returnPolicyRef={returnPolicyRef}
        />

        {/* Related Products (only when real related items exist) */}
        {relatedProducts.length > 0 && (
          <section
            aria-labelledby="related-products-heading"
            className="border-t border-ph-border pt-12 sm:pt-16 space-y-8"
          >
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
                From The Archive
              </p>
              <h2
                id="related-products-heading"
                className="font-sans text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-white"
              >
                Related Pieces
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedProducts.map((rel) => (
                <ProductCard
                  key={rel.id}
                  name={rel.name}
                  slug={rel.slug}
                  category={rel.category}
                  pricePaise={rel.pricePaise}
                  compareAtPaise={rel.compareAtPaise}
                  coverStorageKey={rel.coverStorageKey}
                  coverAlt={rel.coverAlt}
                  hasStock={rel.hasStock}
                  variantCount={rel.variantCount}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
