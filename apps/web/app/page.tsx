import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black text-white px-6">
      {/* Hero */}
      <div className="text-center space-y-6 max-w-2xl">
        <div className="text-sm tracking-[0.4em] uppercase text-zinc-400">
          India-Made Premium Streetwear
        </div>
        <h1 className="text-6xl md:text-8xl font-black tracking-tight">
          PRIME<span className="text-zinc-500">.</span>HOOD
        </h1>
        <p className="text-zinc-400 text-lg max-w-md mx-auto">
          Every piece tells a story. Scan yours.
        </p>
        <div className="flex gap-4 justify-center pt-4">
          <Link
            href="/collections"
            className="px-8 py-3 bg-white text-black font-semibold rounded-sm hover:bg-zinc-200 transition-colors"
          >
            Shop Now
          </Link>
          <Link
            href="/scan"
            className="px-8 py-3 border border-zinc-700 text-white font-semibold rounded-sm hover:bg-zinc-900 transition-colors"
          >
            Scan Your Story
          </Link>
        </div>
      </div>

      {/* Sprint Status Banner */}
      <div className="fixed bottom-4 right-4 bg-zinc-900 border border-zinc-700 rounded-lg p-4 text-xs text-zinc-400 max-w-xs">
        <div className="font-semibold text-zinc-200 mb-1">Sprint 1 — Foundation</div>
        <div>✅ Next.js 16 scaffold &amp; security headers</div>
        <div>✅ Database migrations &amp; RLS ready</div>
        <div>✅ Auth proxy, RBAC &amp; MFA gate active</div>
        <div>⬜ Supabase connected (needs credentials)</div>
      </div>
    </main>
  );
}
