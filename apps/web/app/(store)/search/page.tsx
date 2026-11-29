import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Search",
  description: "Search PRIME.HOOD drops and apparel.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <Link href="/collections" className="text-xs text-zinc-500 hover:text-white">
            ← Browse Collections
          </Link>
          <h1 className="text-3xl font-black tracking-tight mt-2">Search</h1>
        </div>

        <form method="GET" action="/search" className="flex gap-3">
          <input
            type="search"
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search oversized tees, hoodies, drops…"
            className="flex-1 px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-md text-white placeholder-zinc-500"
          />
          <button
            type="submit"
            className="px-6 py-2.5 bg-white text-black font-semibold rounded-md hover:bg-zinc-200 transition-colors"
          >
            Search
          </button>
        </form>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-8 text-center text-sm text-zinc-400">
          {q ? (
            <p>
              Full-text trigram catalogue search for <strong className="text-white">&ldquo;{q}&rdquo;</strong> activates in Sprint 2.
            </p>
          ) : (
            <p>Enter a keyword above to search the PRIME.HOOD catalogue.</p>
          )}
        </div>
      </div>
    </main>
  );
}
