import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Receipt,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ConfirmationStatusPoller } from "@/components/checkout/confirmation-status-poller";
import { formatINR } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Order Confirmation",
  robots: { index: false },
};

interface ItemSnapshot {
  name?: string;
  size?: string;
  colour?: string;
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

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?redirectTo=${encodeURIComponent(`/checkout/confirmation/${orderNumber}`)}`
    );
  }

  // Strictly RLS-scoped customer profile lookup
  const { data: profile } = await supabase
    .from("users")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!profile) {
    redirect("/login");
  }

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, address_snapshot, coupon_code, subtotal_paise, discount_paise, shipping_paise, tax_paise, total_paise, created_at"
    )
    .eq("order_number", orderNumber)
    .eq("user_id", profile.id) // Strict ownership guard
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const [itemsRes, paymentRes] = await Promise.all([
    supabase
      .from("order_items")
      .select("id, sku_snapshot, item_snapshot, quantity, unit_price_paise")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("payments")
      .select("status, provider_payment_id, method, verified_at")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const items = itemsRes.data ?? [];
  const payment = paymentRes.data ?? null;
  const address = (order.address_snapshot ?? {}) as AddressSnapshot;

  const isConfirmedPaid =
    payment?.status === "captured" ||
    ["paid", "confirmed", "processing", "shipped", "delivered"].includes(
      order.status
    );
  const isFailed =
    payment?.status === "failed" ||
    order.status === "cancelled" ||
    order.status === "refunded";
  const isPending = !isConfirmedPaid && !isFailed;

  return (
    <div className="bg-ph-black text-ph-text">
      <div className="container-ph py-10 sm:py-14 max-w-4xl space-y-8">
        {/* Status Hero Card */}
        <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              {isConfirmedPaid ? (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-800 bg-emerald-950/50 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
              ) : isPending ? (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-amber-800 bg-amber-950/50 text-[#F59E0B]">
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </div>
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-800 bg-red-950/50 text-red-400">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
              )}

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F59E0B]">
                  {isConfirmedPaid
                    ? "Order Confirmed"
                    : isPending
                      ? "Verification In Progress"
                      : "Payment Not Confirmed"}
                </p>
                <h1 className="mt-1 font-sans text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {isConfirmedPaid ? (
                    <>
                      Thank you for your{" "}
                      <span className="font-serif italic font-normal text-zinc-200">
                        order.
                      </span>
                    </>
                  ) : isPending ? (
                    "Awaiting Payment Confirmation"
                  ) : (
                    "Payment Could Not Be Completed"
                  )}
                </h1>
                <p className="mt-1.5 text-sm text-zinc-400">
                  Order Reference:{" "}
                  <span className="font-mono font-semibold text-white">
                    #{order.order_number}
                  </span>
                </p>
              </div>
            </div>

            <Badge
              variant={
                isConfirmedPaid ? "success" : isPending ? "limited" : "error"
              }
              size="md"
            >
              {isConfirmedPaid
                ? "Payment Verified"
                : isPending
                  ? "Pending Verification"
                  : "Payment Failed"}
            </Badge>
          </div>

          {isPending && (
            <div className="border-t border-zinc-800/80 pt-4 space-y-3">
              <p className="text-sm text-zinc-300 leading-relaxed">
                Your order record has been created, and Razorpay payment capture confirmation is pending. Once confirmed by the server webhook or status check, your order status will update automatically.
              </p>
              <ConfirmationStatusPoller orderNumber={order.order_number} />
            </div>
          )}

          {isFailed && (
            <div className="border-t border-zinc-800/80 pt-4 space-y-3">
              <p className="text-sm text-zinc-300">
                This order was not charged cleanly or was cancelled before payment capture. You may return to your bag or retry checkout.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/cart"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  Return to Bag
                </Link>
              </div>
            </div>
          )}

          {payment?.provider_payment_id && (
            <p className="border-t border-zinc-800/80 pt-4 text-xs text-zinc-500">
              Razorpay Payment ID:{" "}
              <span className="font-mono text-zinc-300">
                {payment.provider_payment_id}
              </span>
              {payment.method ? ` · Method: ${payment.method}` : ""}
            </p>
          )}
        </section>

        {/* Order Items */}
        <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-800/80 pb-3">
            <Package className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-white">
              Items ({items.length})
            </h2>
          </div>

          <div className="divide-y divide-zinc-800/80">
            {items.map((item) => {
              const snap = (item.item_snapshot ?? {}) as ItemSnapshot;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {snap.name || item.sku_snapshot}
                    </p>
                    <p className="text-xs text-zinc-400">
                      Qty {item.quantity}
                      {snap.size ? ` · Size ${snap.size}` : ""}
                      {snap.colour ? ` · ${snap.colour}` : ""}
                      {` · SKU ${item.sku_snapshot}`}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {formatINR(item.unit_price_paise * item.quantity)}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Delivery & Totals */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-white">
                Shipping Destination
              </h2>
            </div>
            {address.line1 ? (
              <div className="text-sm text-zinc-300 space-y-1">
                <p className="font-semibold text-white">{address.recipient}</p>
                <p>{address.line1}</p>
                {address.line2 && <p>{address.line2}</p>}
                <p>
                  {address.city}, {address.state} —{" "}
                  <span className="font-mono">{address.postal_code}</span>
                </p>
                {address.phone && (
                  <p className="text-xs text-zinc-500">Phone: {address.phone}</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-zinc-500">Address unavailable.</p>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-white">
                Payment Breakdown
              </h2>
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-zinc-400">
                <dt>Subtotal</dt>
                <dd className="text-zinc-200">{formatINR(order.subtotal_paise)}</dd>
              </div>
              {order.discount_paise > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <dt>Discount{order.coupon_code ? ` (${order.coupon_code})` : ""}</dt>
                  <dd>-{formatINR(order.discount_paise)}</dd>
                </div>
              )}
              <div className="flex justify-between text-zinc-400">
                <dt>GST</dt>
                <dd className="text-zinc-200">{formatINR(order.tax_paise)}</dd>
              </div>
              <div className="flex justify-between text-zinc-400">
                <dt>Shipping</dt>
                <dd className="text-zinc-200">{formatINR(order.shipping_paise)}</dd>
              </div>
              <div className="flex justify-between border-t border-zinc-800 pt-3 text-base font-bold text-white">
                <dt>Total</dt>
                <dd>{formatINR(order.total_paise)}</dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Bottom Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <Link
            href={`/account/orders/${order.order_number}`}
            className={buttonVariants({ variant: "outline", size: "md" })}
          >
            View Order Details
          </Link>

          <Link
            href="/collections"
            className={buttonVariants({ variant: "primary", size: "md", className: "gap-2" })}
          >
            <span>Continue Shopping</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
