import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact Support",
  description: "Reach PRIME.HOOD customer support and grievance redressal.",
};

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <Link href="/" className="text-xs text-zinc-500 hover:text-white">
            ← Back to PRIME.HOOD
          </Link>
          <h1 className="text-3xl font-black tracking-tight mt-2">Contact Us</h1>
          <p className="text-zinc-400 text-sm mt-1">
            Order assistance, sizing questions, and SCAN YOUR STORY support.
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-4 text-sm">
          <div>
            <p className="text-zinc-500 text-xs uppercase tracking-wider">Customer Support</p>
            <p className="text-white font-medium mt-1">support@primhood.in</p>
            <p className="text-zinc-400 text-xs mt-0.5">Monday – Saturday, 10:00 AM – 7:00 PM IST</p>
          </div>
          <div className="border-t border-zinc-800 pt-4">
            <p className="text-zinc-500 text-xs uppercase tracking-wider">Policy Links</p>
            <div className="flex flex-wrap gap-4 mt-2 text-xs text-zinc-300">
              <Link href="/policies/shipping" className="underline hover:text-white">Shipping</Link>
              <Link href="/policies/returns" className="underline hover:text-white">Returns &amp; Refunds</Link>
              <Link href="/policies/privacy" className="underline hover:text-white">Privacy</Link>
              <Link href="/policies/terms" className="underline hover:text-white">Terms</Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
