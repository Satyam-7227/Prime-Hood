import Link from "next/link";
import { ArrowLeft, UserCog } from "lucide-react";
import { getAuthenticatedCustomer } from "@/app/account/_lib/get-customer";
import { ProfileForm } from "@/components/account/profile-form";

export default async function EditProfilePage() {
  const { profile } = await getAuthenticatedCustomer("/account/profile/edit");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Account Details
          </p>
          <h2 className="mt-1 font-sans text-xl font-semibold text-white sm:text-2xl">
            Personal Profile
          </h2>
        </div>
        <Link
          href="/account"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Overview</span>
        </Link>
      </div>

      <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3 border-b border-zinc-800/80 pb-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700 bg-[#121214] text-[#F59E0B]">
            <UserCog className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Identity & Contact</h3>
            <p className="text-xs text-zinc-400">
              Keep your name and mobile number current for delivery coordination.
            </p>
          </div>
        </div>

        <ProfileForm initialProfile={profile} />
      </section>
    </div>
  );
}
