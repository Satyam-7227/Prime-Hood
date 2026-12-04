import Link from "next/link";
import { ArrowRight, Package } from "lucide-react";
import { getAuthenticatedCustomer } from "@/app/account/_lib/get-customer";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/utils";

function getOrderStatusVariant(
  status: string
): "default" | "limited" | "outline" | "success" | "error" {
  switch (status) {
    case "delivered":
      return "success";
    case "cancelled":
    case "refunded":
      return "error";
    case "paid":
    case "confirmed":
    case "processing":
    case "shipped":
      return "limited";
    default:
      return "outline";
  }
}

export default async function OrdersPage() {
  const { supabase, profile } = await getAuthenticatedCustomer("/account/orders");

  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, total_paise, subtotal_paise, discount_paise, shipping_paise, tax_paise, created_at"
    )
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  const orderList = orders ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Order Archive
          </p>
          <h2 className="mt-1 font-sans text-xl font-semibold text-white sm:text-2xl">
            Your Orders
          </h2>
        </div>
        <span className="text-xs text-zinc-400">
          {orderList.length} {orderList.length === 1 ? "order" : "orders"}
        </span>
      </div>

      {orderList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#09090B] px-6 py-14 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-800 bg-[#121214] text-zinc-400">
            <Package className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-base font-medium text-white">No orders placed yet</h3>
          <p className="mx-auto max-w-md text-sm text-zinc-400">
            Your confirmed PRIME.HOOD purchases, tax summaries, and courier dispatch details will appear here.
          </p>
          <div className="pt-2">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 rounded-full bg-[#FAFAFA] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#09090B] hover:bg-zinc-200 transition-colors"
            >
              <span>Browse Collections</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {orderList.map((order) => (
            <Link
              key={order.id}
              href={`/account/orders/${order.order_number}`}
              className="group block rounded-2xl border border-zinc-800 bg-[#09090B] p-5 transition-colors hover:border-zinc-700 hover:bg-[#121214]/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-semibold text-white">
                      #{order.order_number}
                    </span>
                    <Badge variant={getOrderStatusVariant(order.status)} size="sm">
                      {order.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Placed on{" "}
                    {new Date(order.created_at).toLocaleDateString("en-IN", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-sans text-base font-semibold text-white">
                      {formatINR(order.total_paise)}
                    </p>
                    {order.discount_paise > 0 && (
                      <p className="text-[11px] text-emerald-400">
                        Saved {formatINR(order.discount_paise)}
                      </p>
                    )}
                  </div>
                  <ArrowRight
                    className="h-4 w-4 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
