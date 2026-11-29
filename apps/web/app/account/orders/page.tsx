import type { Metadata } from "next";
import Link from "next/link";
import { formatINR } from "@/lib/utils/index";
import { getAuthenticatedCustomer } from "../_lib/get-customer";

export const metadata: Metadata = {
  title: "My Orders",
  robots: { index: false },
};

export default async function AccountOrdersPage() {
  const { supabase, profile } = await getAuthenticatedCustomer("/account/orders");

  const { data: orders } = await supabase
    .from("orders")
    .select("id, order_number, status, total_paise, created_at")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black">My Orders</h1>
            <p className="text-zinc-400 text-sm mt-1">Order history, tracking and invoices.</p>
          </div>
          <Link href="/account" className="text-sm text-zinc-400 hover:text-white">
            ← Back to Account
          </Link>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg">
          {!orders || orders.length === 0 ? (
            <div className="px-6 py-12 text-center text-zinc-500 text-sm">
              You haven&apos;t placed any orders yet.{" "}
              <Link href="/collections" className="text-white underline">
                Browse drops
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/account/orders/${order.order_number}`}
                  className="px-6 py-4 flex items-center justify-between hover:bg-zinc-800/50 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{order.order_number}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {new Date(order.created_at).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      {order.status.replace("_", " ")}
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {formatINR(order.total_paise)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
