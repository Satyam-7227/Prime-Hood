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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Account Protection
          </p>
          <h2 className="mt-1 font-sans text-xl font-semibold text-white sm:text-2xl">
            Security &amp; MFA
          </h2>
          <p className="text-zinc-400 text-xs mt-1">
            Manage your password and authenticator-app two-factor authentication.
          </p>
        </div>
        <Link
          href="/account"
          className="text-xs font-medium text-zinc-400 hover:text-white transition-colors"
        >
          ← Overview
        </Link>
      </div>

      <SecuritySettings
        initialFactors={initialFactors}
        mfaEnrollPrompt={params.mfa_enroll === "1"}
        mfaChallengePrompt={params.mfa_challenge === "1"}
        redirectTo={params.redirectTo}
      />
    </div>
  );
}
