import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatINR } from "@/lib/utils/index";
import { getAuthenticatedCustomer } from "../../_lib/get-customer";

export const metadata: Metadata = {
  title: "Order Details",
  robots: { index: false },
};

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  const { supabase, profile } = await getAuthenticatedCustomer(`/account/orders/${number}`);

  const { data: order } = await supabase
    .from("orders")
    .select("*")
    .eq("order_number", number)
    .eq("user_id", profile.id) // Explicit ownership guard + RLS
    .single();

  if (!order) notFound();

  const { data: items } = await supabase
    .from("order_items")
    .select("id, sku_snapshot, item_snapshot, quantity, unit_price_paise, tax_paise")
    .eq("order_id", order.id);

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-zinc-500 uppercase tracking-wider">Order</p>
            <h1 className="text-3xl font-black mt-0.5">{order.order_number}</h1>
          </div>
          <Link href="/account/orders" className="text-sm text-zinc-400 hover:text-white">
            ← All Orders
          </Link>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-zinc-400">Status</span>
            <span className="px-2.5 py-0.5 rounded bg-zinc-800 text-white font-medium">
              {order.status.replace("_", " ")}
            </span>
          </div>

          <div className="border-t border-zinc-800 pt-4 divide-y divide-zinc-800">
            {(items ?? []).map((item) => {
              const snap = item.item_snapshot as Record<string, string | number> | null;
              return (
                <div key={item.id} className="py-3 flex justify-between text-sm">
                  <div>
                    <p className="text-white font-medium">{String(snap?.name ?? item.sku_snapshot)}</p>
                    <p className="text-xs text-zinc-500">
                      SKU: {item.sku_snapshot} · Qty: {item.quantity}
                    </p>
                  </div>
                  <p className="text-white font-medium">
                    {formatINR(item.unit_price_paise * item.quantity)}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="border-t border-zinc-800 pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-zinc-400">
              <span>Subtotal</span>
              <span>{formatINR(order.subtotal_paise)}</span>
            </div>
            <div className="flex justify-between text-zinc-400">
              <span>Shipping</span>
              <span>{order.shipping_paise === 0 ? "Free" : formatINR(order.shipping_paise)}</span>
            </div>
            <div className="flex justify-between text-zinc-400">
              <span>GST</span>
              <span>{formatINR(order.tax_paise)}</span>
            </div>
            <div className="flex justify-between text-white font-bold pt-2 border-t border-zinc-800">
              <span>Total</span>
              <span>{formatINR(order.total_paise)}</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
