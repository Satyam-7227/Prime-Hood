import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer";
import { createPublicClient } from "@/lib/supabase/public";
import { getCollectionDetailBySlug } from "@/lib/catalogue/queries";
import {
  getProductAssetUrl,
  parseSearchFilterParams,
} from "@/lib/catalogue/utils";

interface Props {
  params: Promise<{ slug: string }>;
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

export default async function CollectionDetailPage({
  params,
  searchParams,
}: Props) {
  const [{ slug }, rawSearchParams] = await Promise.all([params, searchParams]);
  const detail = await getCollectionDetailBySlug(slug);

  if (!detail) notFound();

  const { collection, products } = detail;
  const filters = parseSearchFilterParams(rawSearchParams);
  const coverUrl = getProductAssetUrl(collection.imageKey);

  return (
    <div className="bg-ph-black text-ph-text">
      {/* Collection Header */}
      <section className="border-b border-ph-border bg-ph-black">
        <div className="container-ph py-10 sm:py-14 space-y-6">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs text-ph-subtle"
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
            <span aria-hidden="true">/</span>
            <span className="text-ph-muted">{collection.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div
              className={
                coverUrl ? "lg:col-span-7 space-y-3" : "lg:col-span-12 space-y-3"
              }
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
                Collection
              </p>
              <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-[-0.025em] text-white">
                {collection.name}
              </h1>
              {collection.description && (
                <p className="text-sm sm:text-base text-ph-muted max-w-2xl leading-relaxed">
                  {collection.description}
                </p>
              )}
            </div>

            {coverUrl && (
              <div className="lg:col-span-5">
                <div className="aspect-[16/9] relative rounded-xl overflow-hidden border border-ph-border bg-ph-surface">
                  <Image
                    src={coverUrl}
                    alt={collection.name}
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="object-cover"
                    priority
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Filterable Product Grid */}
      <section className="container-ph py-12 sm:py-16">
        <CatalogueExplorer
          products={products}
          filters={filters}
          basePath={`/collections/${collection.slug}`}
          emptyTitle="No pieces in this collection yet"
          emptyMessage="Published pieces assigned to this collection will appear here automatically."
          emptyActionHref="/collections"
          emptyActionLabel="Browse All Collections"
        />
      </section>
    </div>
  );
}
