import Link from "next/link";
import { ArrowRight, ScanLine, Sparkles } from "lucide-react";
import { getAuthenticatedCustomer } from "@/app/account/_lib/get-customer";
import { Badge } from "@/components/ui/badge";

export default async function StoriesPage() {
  const { supabase, profile } = await getAuthenticatedCustomer(
    "/account/stories"
  );

  const { data: stories } = await supabase
    .from("stories")
    .select("id, content, media_keys, visibility, moderation_state, created_at")
    .eq("owner_id", profile.id)
    .eq("deleted", false)
    .order("created_at", { ascending: false });

  const storyList = stories ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F59E0B]">
            SCAN YOUR STORY
          </p>
          <h2 className="mt-1 font-sans text-xl font-semibold text-white sm:text-2xl">
            My{" "}
            <span className="font-serif italic font-normal text-zinc-200">
              Stories
            </span>
          </h2>
        </div>

        <Badge variant="outline" size="sm">
          Camera Lookup Coming Soon
        </Badge>
      </div>

      {storyList.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-zinc-800 bg-[#09090B] px-6 py-14 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-800 bg-[#121214] text-[#F59E0B]">
            <ScanLine className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-white">
              No garment stories linked yet
            </h3>
            <p className="mx-auto max-w-lg text-sm text-zinc-400 leading-relaxed">
              PRIME.HOOD garments carry woven artwork instead of QR codes. Once artwork recognition launches, pointing a camera at your hoodie or tee will open its story and matching product edition here.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-[#121214] px-5 py-2.5 text-xs font-medium text-white hover:border-zinc-500 transition-colors"
            >
              <span>Explore Current Editions</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {storyList.map((story) => (
            <article
              key={story.id}
              className="rounded-2xl border border-zinc-800 bg-[#09090B] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                  <h3 className="font-sans text-base font-semibold text-white">
                    Garment Story
                  </h3>
                </div>
                <Badge variant="outline" size="sm">
                  {story.visibility}
                </Badge>
              </div>
              {story.content && (
                <p className="text-sm text-zinc-400 leading-relaxed line-clamp-3">
                  {story.content}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Created{" "}
                {new Date(story.created_at).toLocaleDateString("en-IN", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
