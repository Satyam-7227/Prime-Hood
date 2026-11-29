import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedCustomer } from "../_lib/get-customer";

export const metadata: Metadata = {
  title: "My Stories — SCAN YOUR STORY",
  robots: { index: false },
};

export default async function AccountStoriesPage() {
  const { supabase, profile } = await getAuthenticatedCustomer("/account/stories");

  const { data: stories } = await supabase
    .from("stories")
    .select("id, visibility, content, created_at, physical_item_id")
    .eq("owner_id", profile.id)
    .eq("deleted", false)
    .order("created_at", { ascending: false });

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black">My Stories</h1>
            <p className="text-zinc-400 text-sm mt-1">
              All stories are private by default until you choose to share them.
            </p>
          </div>
          <Link href="/account" className="text-sm text-zinc-400 hover:text-white">
            ← Back to Account
          </Link>
        </div>

        {!stories || stories.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-8 text-center space-y-4">
            <p className="text-zinc-400 text-sm">
              You haven&apos;t claimed any PRIME.HOOD pieces yet. Story claiming and editor launch in Sprint 7.
            </p>
            <Link
              href="/scan"
              className="inline-block px-5 py-2 bg-white text-black text-sm font-semibold rounded-sm hover:bg-zinc-200 transition-colors"
            >
              Go to Scanner
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {stories.map((story) => (
              <div key={story.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 uppercase">
                    {story.visibility}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {new Date(story.created_at).toLocaleDateString("en-IN")}
                  </span>
                </div>
                <p className="text-sm text-zinc-300 mt-3 line-clamp-2">
                  {story.content ?? "No text added yet."}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
