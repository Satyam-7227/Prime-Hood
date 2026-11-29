import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Your Bag",
  robots: { index: false },
};

export default function CartPage() {
  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-black tracking-tight">Your Bag</h1>
          <Link href="/collections" className="text-sm text-zinc-400 hover:text-white">
            Continue shopping →
          </Link>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-10 text-center space-y-4">
          <p className="text-zinc-400 text-sm">
            Interactive cart management, coupon verification, and Razorpay checkout complete in Sprints 4–5.
          </p>
          <Link
            href="/collections"
            className="inline-block px-6 py-2.5 bg-white text-black font-semibold text-sm rounded-sm hover:bg-zinc-200 transition-colors"
          >
            Browse Collections
          </Link>
        </div>
      </div>
    </main>
  );
}
