import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

export interface CollectionCardItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_key: string | null;
}

export function CollectionsGrid({
  collections,
}: {
  collections: CollectionCardItem[];
}) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const hasValidSupabaseUrl =
    Boolean(supabaseUrl) && !supabaseUrl?.includes("placeholder.supabase.co");

  return (
    <section
      aria-labelledby="collections-heading"
      className="py-16 sm:py-20 border-b border-ph-border bg-ph-black"
    >
      <div className="container-ph space-y-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
              Curated Series
            </p>
            <h2
              id="collections-heading"
              className="font-sans text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-[-0.025em] text-white"
            >
              Collections
            </h2>
          </div>

          <Link
            href="/collections"
            className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-ph-muted hover:text-white transition-colors self-start sm:self-auto"
          >
            <span>View All Collections</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Collections Grid or Honest Empty State */}
        {collections.length === 0 ? (
          <div className="bg-ph-graphite border border-ph-border rounded-xl p-10 sm:p-14 text-center space-y-2.5">
            <p className="font-sans text-base sm:text-lg font-semibold tracking-[-0.01em] text-white">
              Collections dropping soon
            </p>
            <p className="text-sm text-ph-muted max-w-md mx-auto leading-relaxed">
              Active collections published in the catalogue will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {collections.map((col) => {
              const imageUrl =
                col.image_key && hasValidSupabaseUrl
                  ? `${supabaseUrl}/storage/v1/object/public/product-assets/${col.image_key}`
                  : null;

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
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-ph-surface to-ph-black">
                        <span className="font-sans text-lg font-semibold tracking-[-0.01em] text-white/90">
                          {col.name}
                        </span>
                        <span className="mt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-ph-subtle">
                          Cover imagery pending
                        </span>
                      </div>
                    )}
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
  );
}
