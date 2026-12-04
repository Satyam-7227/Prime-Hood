import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, PackageCheck, Receipt, Truck } from "lucide-react";
import { getAuthenticatedCustomer } from "@/app/account/_lib/get-customer";
import { Badge } from "@/components/ui/badge";
import { PrintReceiptButton } from "@/components/account/print-receipt-button";
import { formatINR } from "@/lib/utils";

interface ItemSnapshot {
  name?: string;
  product_name?: string;
  title?: string;
  size?: string;
  colour?: string;
  color?: string;
}

interface AddressSnapshot {
  recipient?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  city?: string;
  state?: string;
  postal_code?: string;
}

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

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  const { supabase, profile } = await getAuthenticatedCustomer(
    `/account/orders/${number}`
  );

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, address_snapshot, coupon_code, subtotal_paise, discount_paise, shipping_paise, tax_paise, total_paise, notes, created_at"
    )
    .eq("order_number", number)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const [itemsRes, shipmentsRes] = await Promise.all([
    supabase
      .from("order_items")
      .select("id, sku_snapshot, item_snapshot, quantity, unit_price_paise, tax_paise")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("shipments")
      .select("id, provider, courier, awb, status, shipped_at, delivered_at")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  const items = itemsRes.data ?? [];
  const shipment = shipmentsRes.data?.[0] ?? null;
  const address = (order.address_snapshot ?? {}) as AddressSnapshot;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/account/orders"
          className="print:hidden inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Orders</span>
        </Link>

        <PrintReceiptButton />
      </div>

      {/* Order Header Card */}
      <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 print:border-zinc-300 print:bg-white print:text-black">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800/80 pb-5 print:border-zinc-200">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
              Order Summary
            </p>
            <h2 className="mt-1 font-mono text-2xl font-bold text-white print:text-black">
              #{order.order_number}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Placed on{" "}
              {new Date(order.created_at).toLocaleString("en-IN", {
                dateStyle: "long",
                timeStyle: "short",
              })}
            </p>
          </div>
          <Badge variant={getOrderStatusVariant(order.status)} size="md">
            {order.status.replace(/_/g, " ")}
          </Badge>
        </div>

        {/* Shipment Status (Real DB Facts Only) */}
        <div className="mt-5 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-zinc-800/80 bg-[#121214] p-4 print:bg-zinc-50 print:border-zinc-200">
          <div className="flex items-start gap-3">
            <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white print:text-black">
                Dispatch & Courier
              </p>
              {shipment ? (
                <div className="space-y-0.5 text-xs text-zinc-300 print:text-zinc-700">
                  <p>
                    Status:{" "}
                    <span className="font-semibold capitalize text-white print:text-black">
                      {shipment.status.replace(/_/g, " ")}
                    </span>
                    {shipment.courier ? ` via ${shipment.courier}` : ""}
                  </p>
                  {shipment.awb && (
                    <p>
                      AWB / Tracking ID:{" "}
                      <span className="font-mono text-white print:text-black">
                        {shipment.awb}
                      </span>
                    </p>
                  )}
                  {shipment.shipped_at && (
                    <p>
                      Shipped:{" "}
                      {new Date(shipment.shipped_at).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  )}
                  {shipment.delivered_at && (
                    <p className="text-emerald-400">
                      Delivered:{" "}
                      {new Date(shipment.delivered_at).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-zinc-400">
                  Courier and AWB tracking details will appear here once your order is dispatched.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Line Items */}
      <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 print:border-zinc-300 print:bg-white print:text-black">
        <div className="mb-4 flex items-center gap-2">
          <PackageCheck className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
          <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-white print:text-black">
            Items Ordered ({items.length})
          </h3>
        </div>

        <div className="divide-y divide-zinc-800/80 print:divide-zinc-200">
          {items.map((item) => {
            const snap = (item.item_snapshot ?? {}) as ItemSnapshot;
            const title =
              snap.name || snap.product_name || snap.title || item.sku_snapshot;
            const colour = snap.colour || snap.color;
            const lineTotal = item.unit_price_paise * item.quantity;

            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-1 last:pb-1"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white print:text-black">
                    {title}
                  </p>
                  <p className="text-xs text-zinc-400">
                    SKU: <span className="font-mono">{item.sku_snapshot}</span>
                    {snap.size ? ` · Size ${snap.size}` : ""}
                    {colour ? ` · ${colour}` : ""}
                    {` · Qty ${item.quantity}`}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-semibold text-white print:text-black">
                    {formatINR(lineTotal)}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {formatINR(item.unit_price_paise)} each
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shipping Destination & Payment Breakdown */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 print:border-zinc-300 print:bg-white print:text-black">
          <div className="mb-4 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-white print:text-black">
              Delivery Address
            </h3>
          </div>
          {address.line1 ? (
            <div className="space-y-1 text-sm text-zinc-300 print:text-zinc-800">
              <p className="font-semibold text-white print:text-black">
                {address.recipient}
              </p>
              <p>{address.line1}</p>
              {address.line2 && <p>{address.line2}</p>}
              <p>
                {address.city}, {address.state} —{" "}
                <span className="font-mono">{address.postal_code}</span>
              </p>
              {address.phone && (
                <p className="pt-1 text-xs text-zinc-500">Phone: {address.phone}</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-zinc-400">Address details unavailable.</p>
          )}
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 print:border-zinc-300 print:bg-white print:text-black">
          <div className="mb-4 flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-white print:text-black">
              Payment Summary
            </h3>
          </div>

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between text-zinc-400">
              <dt>Subtotal</dt>
              <dd className="text-zinc-200 print:text-black">
                {formatINR(order.subtotal_paise)}
              </dd>
            </div>
            {order.discount_paise > 0 && (
              <div className="flex justify-between text-emerald-400">
                <dt>
                  Discount{order.coupon_code ? ` (${order.coupon_code})` : ""}
                </dt>
                <dd>-{formatINR(order.discount_paise)}</dd>
              </div>
            )}
            <div className="flex justify-between text-zinc-400">
              <dt>Shipping</dt>
              <dd className="text-zinc-200 print:text-black">
                {formatINR(order.shipping_paise)}
              </dd>
            </div>
            <div className="flex justify-between text-zinc-400">
              <dt>GST</dt>
              <dd className="text-zinc-200 print:text-black">
                {formatINR(order.tax_paise)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-zinc-800 pt-3 text-base font-semibold text-white print:border-zinc-300 print:text-black">
              <dt>Total Paid</dt>
              <dd>{formatINR(order.total_paise)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
