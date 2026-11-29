import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedCustomer } from "../_lib/get-customer";

export const metadata: Metadata = {
  title: "Wishlist",
  robots: { index: false },
};

export default async function AccountWishlistPage() {
  const { supabase, profile } = await getAuthenticatedCustomer("/account/wishlist");

  const { data: items } = await supabase
    .from("wishlists")
    .select("id, product_id, variant_id, created_at")
    .eq("user_id", profile.id);

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black">Wishlist</h1>
            <p className="text-zinc-400 text-sm mt-1">Saved drops you&apos;re keeping an eye on.</p>
          </div>
          <Link href="/account" className="text-sm text-zinc-400 hover:text-white">
            ← Back to Account
          </Link>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-8 text-center text-sm text-zinc-400">
          {items && items.length > 0 ? (
            <p>{items.length} saved item(s). Interactive wishlist management activates in Sprint 3.</p>
          ) : (
            <p>
              Your wishlist is empty.{" "}
              <Link href="/collections" className="text-white underline">
                Explore drops
              </Link>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
