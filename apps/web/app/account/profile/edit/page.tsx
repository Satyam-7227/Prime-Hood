import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedCustomer } from "../../_lib/get-customer";

export const metadata: Metadata = {
  title: "Edit Profile",
  robots: { index: false },
};

export default async function AccountProfileEditPage() {
  const { profile } = await getAuthenticatedCustomer("/account/profile/edit");

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-black">Profile Details</h1>
          <Link href="/account" className="text-sm text-zinc-400 hover:text-white">
            ← Back to Account
          </Link>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-4 text-sm">
          <div>
            <span className="text-zinc-500">Name</span>
            <p className="text-white mt-0.5">{profile.name ?? "—"}</p>
          </div>
          <div>
            <span className="text-zinc-500">Email</span>
            <p className="text-white mt-0.5">{profile.email}</p>
          </div>
          <div>
            <span className="text-zinc-500">Phone</span>
            <p className="text-white mt-0.5">{profile.phone ?? "—"}</p>
          </div>
          <p className="text-xs text-zinc-500 pt-2 border-t border-zinc-800">
            Self-service profile editing activates in Sprint 3.
          </p>
        </div>
      </div>
    </main>
  );
}
