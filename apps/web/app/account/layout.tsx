import type { ReactNode } from "react";
import { StoreShell } from "@/components/layout/store-shell";
import { AccountNav } from "@/components/account/account-nav";
import { getAuthenticatedCustomer } from "@/app/account/_lib/get-customer";

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { profile } = await getAuthenticatedCustomer("/account");

  return (
    <StoreShell>
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {/* Editorial Account Banner */}
        <header className="mb-8 border-b border-zinc-800/80 pb-6 print:hidden">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F59E0B]">
            PRIME.HOOD Member Portal
          </p>
          <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h1 className="font-sans text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {profile.name ? (
                <>
                  Welcome back,{" "}
                  <span className="font-serif italic font-normal text-zinc-200">
                    {profile.name}.
                  </span>
                </>
              ) : (
                <>
                  Your{" "}
                  <span className="font-serif italic font-normal text-zinc-200">
                    account.
                  </span>
                </>
              )}
            </h1>
            <p className="text-xs text-zinc-400">{profile.email}</p>
          </div>
        </header>

        {/* Responsive Navigation + Content Grid */}
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10">
          <aside className="lg:w-64 lg:shrink-0">
            <AccountNav />
          </aside>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </StoreShell>
  );
}
