import { notFound } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import type { Metadata } from "next";
import { formatINR } from "@/lib/utils/index";
import { AddToCartButton } from "./add-to-cart-button";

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
  const db = createPublicClient();
  if (!db) notFound();

  const { data: product } = await db
    .from("products")
    .select(`
      id, name, slug, description, brand, category, tax_category, gst_rate_bps, return_policy_ref,
      product_variants (
        id, sku, size, colour, fit, price_paise, compare_at_paise, active, weight_grams,
        inventory_balances ( on_hand, reserved, safety_stock )
      ),
      product_media ( id, storage_key, alt_text, sort_order, media_type, variant_id )
    `)
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (!product) notFound();

  const activeVariants = product.product_variants?.filter((v) => v.active) ?? [];
  const sortedMedia = [...(product.product_media ?? [])].sort((a, b) => a.sort_order - b.sort_order);

  // Build structured product data for SEO (only when accurate)
  const lowestPrice = activeVariants.length > 0
    ? Math.min(...activeVariants.map((v) => v.price_paise))
    : null;

  const availableSizes = [...new Set(activeVariants.map((v) => v.size).filter(Boolean))];
  const availableColours = [...new Set(activeVariants.map((v) => v.colour).filter(Boolean))];

  function getVariantAts(variant: typeof activeVariants[0]): number {
    const bal = Array.isArray(variant.inventory_balances)
      ? variant.inventory_balances[0]
      : variant.inventory_balances;
    if (!bal) return 0;
    return Math.max(0, bal.on_hand - bal.reserved - bal.safety_stock);
  }

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Media */}
          <div className="space-y-3">
            {sortedMedia.length > 0 ? (
              <>
                <div className="aspect-square bg-zinc-900 rounded-lg overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-assets/${sortedMedia[0].storage_key}`}
                    alt={sortedMedia[0].alt_text ?? product.name}
                    className="w-full h-full object-cover"
                    fetchPriority="high"
                  />
                </div>
                {sortedMedia.length > 1 && (
                  <div className="grid grid-cols-4 gap-2">
                    {sortedMedia.slice(1, 5).map((media) => (
                      <div key={media.id} className="aspect-square bg-zinc-900 rounded overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-assets/${media.storage_key}`}
                          alt={media.alt_text ?? product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="aspect-square bg-zinc-900 rounded-lg flex items-center justify-center text-zinc-600">
                No image
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6">
            <div>
              {product.brand && (
                <p className="text-xs text-zinc-500 uppercase tracking-widest mb-1">{product.brand}</p>
              )}
              <h1 className="text-3xl font-black tracking-tight">{product.name}</h1>
              {lowestPrice !== null && (
                <div className="flex items-baseline gap-3 mt-3">
                  <span className="text-2xl font-bold">{formatINR(lowestPrice)}</span>
                  {activeVariants[0]?.compare_at_paise && (
                    <span className="text-lg text-zinc-500 line-through">
                      {formatINR(activeVariants[0].compare_at_paise)}
                    </span>
                  )}
                  <span className="text-xs text-zinc-500">incl. GST</span>
                </div>
              )}
            </div>

            {/* Add to Cart — client component handles variant selection */}
            <AddToCartButton
              productId={product.id}
              variants={activeVariants.map((v) => ({
                id: v.id,
                sku: v.sku,
                size: v.size ?? "",
                colour: v.colour ?? "",
                fit: v.fit ?? "",
                pricePaise: v.price_paise,
                compareAtPaise: v.compare_at_paise ?? null,
                ats: getVariantAts(v),
              }))}
              availableSizes={availableSizes.filter(Boolean) as string[]}
              availableColours={availableColours.filter(Boolean) as string[]}
            />

            {/* Description */}
            {product.description && (
              <div className="border-t border-zinc-800 pt-6">
                <h2 className="text-sm font-semibold text-zinc-300 mb-2">About this piece</h2>
                <p className="text-zinc-400 text-sm leading-relaxed">{product.description}</p>
              </div>
            )}

            {/* Return policy */}
            <div className="border-t border-zinc-800 pt-4 text-xs text-zinc-500 space-y-1">
              <p>🚚 Free shipping on orders above ₹499</p>
              <p>↩️ 7-day return policy on unworn items</p>
              <p>🔒 Secure checkout via Razorpay</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
