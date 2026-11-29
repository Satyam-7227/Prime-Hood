import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedCustomer } from "../_lib/get-customer";

export const metadata: Metadata = {
  title: "Saved Addresses",
  robots: { index: false },
};

export default async function AccountAddressesPage() {
  const { supabase, profile } = await getAuthenticatedCustomer("/account/addresses");

  const { data: addresses } = await supabase
    .from("addresses")
    .select("*")
    .eq("user_id", profile.id)
    .order("is_default", { ascending: false });

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black">Addresses</h1>
            <p className="text-zinc-400 text-sm mt-1">Manage your delivery addresses across India.</p>
          </div>
          <Link href="/account" className="text-sm text-zinc-400 hover:text-white">
            ← Back to Account
          </Link>
        </div>

        {!addresses || addresses.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-8 text-center text-sm text-zinc-400">
            No saved addresses yet. Address creation &amp; editing activates in Sprint 3.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div key={addr.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 text-sm space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-white">{addr.recipient}</p>
                  {addr.is_default && (
                    <span className="text-xs px-2 py-0.5 bg-zinc-800 text-zinc-300 rounded">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-zinc-400">{addr.line1}</p>
                {addr.line2 && <p className="text-zinc-400">{addr.line2}</p>}
                <p className="text-zinc-400">
                  {addr.city}, {addr.state} — {addr.postal_code}
                </p>
                <p className="text-zinc-500 text-xs pt-1">Phone: {addr.phone}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
