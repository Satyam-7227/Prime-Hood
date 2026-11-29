import { createPublicClient } from "@/lib/supabase/public";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Collections",
  description: "Browse all PRIME.HOOD collections.",
};

// ISR — revalidate every 60 seconds
export const revalidate = 60;

export default async function CollectionsPage() {
  const db = createPublicClient();
  let collections: Array<{
    id: string;
    name: string;
    slug: string;
    description: string | null;
    image_key: string | null;
  }> | null = null;

  if (db) {
    const { data } = await db
      .from("collections")
      .select("id, name, slug, description, image_key")
      .eq("status", "active")
      .order("sort_order");
    collections = data;
  }

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-black tracking-tight mb-2">Collections</h1>
        <p className="text-zinc-400 mb-10">Every drop tells a story.</p>

        {!collections || collections.length === 0 ? (
          <div className="text-center py-24 text-zinc-500">
            <p className="text-lg">New drops coming soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {collections.map((col) => (
              <Link
                key={col.id}
                href={`/collections/${col.slug}`}
                className="group block bg-zinc-900 rounded-lg overflow-hidden hover:bg-zinc-800 transition-colors border border-zinc-800"
              >
                <div className="aspect-square bg-zinc-800 flex items-center justify-center">
                  {col.image_key ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-assets/${col.image_key}`}
                      alt={col.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="text-zinc-600 text-sm">No image</div>
                  )}
                </div>
                <div className="p-5">
                  <h2 className="text-lg font-bold text-white group-hover:text-zinc-200">
                    {col.name}
                  </h2>
                  {col.description && (
                    <p className="text-zinc-400 text-sm mt-1 line-clamp-2">{col.description}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
