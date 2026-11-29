import { notFound } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import Link from "next/link";
import type { Metadata } from "next";
import { formatINR } from "@/lib/utils/index";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ size?: string; colour?: string; sort?: string; page?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const db = createPublicClient();
  if (!db) return { title: "Collections" };

  const { data: col } = await db
    .from("collections")
    .select("name, description")
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (!col) return { title: "Not Found" };
  return {
    title: col.name,
    description: col.description ?? undefined,
  };
}

export const revalidate = 60;

export default async function CollectionDetailPage({ params }: Props) {
  const { slug } = await params;
  const db = createPublicClient();
  if (!db) notFound();

  // Load collection
  const { data: collection } = await db
    .from("collections")
    .select("id, name, description")
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (!collection) notFound();

  // Load products in collection with variants and stock
  const { data: productCollections } = await db
    .from("product_collections")
    .select(`
      products (
        id, name, slug, description, status,
        product_variants (
          id, sku, size, colour, price_paise, compare_at_paise, active,
          inventory_balances ( on_hand, reserved, safety_stock )
        ),
        product_media ( storage_key, alt_text, sort_order, media_type )
      )
    `)
    .eq("collection_id", collection.id)
    .order("sort_order");

  const products = (productCollections ?? [])
    .map((pc) => pc.products)
    .filter((p): p is NonNullable<typeof p> => Boolean(p) && p.status === "active");

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Breadcrumb */}
        <nav className="text-xs text-zinc-500 mb-6">
          <Link href="/collections" className="hover:text-white">Collections</Link>
          <span className="mx-2">/</span>
          <span className="text-zinc-300">{collection.name}</span>
        </nav>

        <h1 className="text-4xl font-black tracking-tight mb-2">{collection.name}</h1>
        {collection.description && (
          <p className="text-zinc-400 mb-10 max-w-xl">{collection.description}</p>
        )}

        {products.length === 0 ? (
          <div className="text-center py-24 text-zinc-500">
            <p>No products in this collection yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((product) => {
              if (!product) return null;
              const variants = product.product_variants ?? [];
              const activeVariants = variants.filter((v) => v.active);
              const lowestPrice = activeVariants.length > 0
                ? Math.min(...activeVariants.map((v) => v.price_paise))
                : null;
              const hasStock = activeVariants.some((v) => {
                const bal = Array.isArray(v.inventory_balances) ? v.inventory_balances[0] : v.inventory_balances;
                if (!bal) return false;
                return (bal.on_hand - bal.reserved - bal.safety_stock) > 0;
              });
              const coverMedia = (product.product_media ?? [])
                .sort((a, b) => a.sort_order - b.sort_order)[0];

              return (
                <Link
                  key={product.id}
                  href={`/products/${product.slug}`}
                  className="group block"
                >
                  <div className="aspect-square bg-zinc-900 rounded-lg overflow-hidden mb-3 relative">
                    {coverMedia ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-assets/${coverMedia.storage_key}`}
                        alt={coverMedia.alt_text ?? product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600 text-sm">
                        No image
                      </div>
                    )}
                    {!hasStock && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <span className="text-white text-sm font-medium bg-black/80 px-3 py-1 rounded">
                          Out of Stock
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="text-white font-medium text-sm group-hover:text-zinc-300">
                      {product.name}
                    </h3>
                    {lowestPrice !== null && (
                      <p className="text-zinc-400 text-sm mt-0.5">
                        {formatINR(lowestPrice)}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
