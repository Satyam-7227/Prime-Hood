import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SecuritySettings } from "./security-settings";

export const metadata: Metadata = {
  title: "Account Security",
  robots: { index: false },
};

export default async function AccountSecurityPage({
  searchParams,
}: {
  searchParams: Promise<{
    mfa_enroll?: string;
    mfa_challenge?: string;
    redirectTo?: string;
  }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?redirectTo=/account/security");

  const [{ data: factorsData }, params] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    searchParams,
  ]);

  const initialFactors = (factorsData?.totp ?? []).map((f) => ({
    id: f.id,
    friendly_name: f.friendly_name,
    status: f.status,
  }));

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black">Security &amp; MFA</h1>
            <p className="text-zinc-400 text-sm mt-1">
              Manage your password and two-factor authentication.
            </p>
          </div>
          <Link href="/account" className="text-sm text-zinc-400 hover:text-white">
            ← Back to Account
          </Link>
        </div>

        <SecuritySettings
          initialFactors={initialFactors}
          mfaEnrollPrompt={params.mfa_enroll === "1"}
          mfaChallengePrompt={params.mfa_challenge === "1"}
          redirectTo={params.redirectTo}
        />
      </div>
    </main>
  );
}
