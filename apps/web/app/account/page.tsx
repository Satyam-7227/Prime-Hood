import Link from "next/link";
import {
  ArrowRight,
  Heart,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  UserCog,
} from "lucide-react";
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

export default async function AccountPage() {
  const { supabase, profile } = await getAuthenticatedCustomer("/account");

  const [ordersRes, addressCountRes, wishlistCountRes] = await Promise.all([
    supabase
      .from("orders")
      .select("id, order_number, status, total_paise, created_at")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("addresses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id),
    supabase
      .from("wishlists")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id),
  ]);

  const recentOrders = ordersRes.data ?? [];
  const addressCount = addressCountRes.count ?? 0;
  const wishlistCount = wishlistCountRes.count ?? 0;

  return (
    <div className="space-y-8">
      {/* Quick Snapshot Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/account/orders"
          className="group rounded-2xl border border-zinc-800 bg-[#09090B] p-5 transition-colors hover:border-zinc-700"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-400">
              Orders
            </span>
            <Package className="h-4 w-4 text-zinc-500 group-hover:text-[#F59E0B] transition-colors" aria-hidden="true" />
          </div>
          <p className="mt-3 font-sans text-2xl font-bold text-white">
            {recentOrders.length}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Track & view past receipts
          </p>
        </Link>

        <Link
          href="/account/addresses"
          className="group rounded-2xl border border-zinc-800 bg-[#09090B] p-5 transition-colors hover:border-zinc-700"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-400">
              Saved Addresses
            </span>
            <MapPin className="h-4 w-4 text-zinc-500 group-hover:text-[#F59E0B] transition-colors" aria-hidden="true" />
          </div>
          <p className="mt-3 font-sans text-2xl font-bold text-white">
            {addressCount}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            India delivery destinations
          </p>
        </Link>

        <Link
          href="/account/wishlist"
          className="group rounded-2xl border border-zinc-800 bg-[#09090B] p-5 transition-colors hover:border-zinc-700"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-400">
              Wishlist
            </span>
            <Heart className="h-4 w-4 text-zinc-500 group-hover:text-[#F59E0B] transition-colors" aria-hidden="true" />
          </div>
          <p className="mt-3 font-sans text-2xl font-bold text-white">
            {wishlistCount}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Saved pieces & silhouettes
          </p>
        </Link>
      </div>

      {/* Profile Summary Card */}
      <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
          <div className="flex items-center gap-2.5">
            <UserCog className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-white">
              Member Profile
            </h2>
          </div>
          <Link
            href="/account/profile/edit"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
          >
            <span>Edit Profile</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-[0.12em] text-zinc-500">
              Name
            </dt>
            <dd className="mt-1 font-medium text-white">
              {profile.name || "Not provided"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-[0.12em] text-zinc-500">
              Email
            </dt>
            <dd className="mt-1 font-medium text-zinc-200 break-all">
              {profile.email}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-[0.12em] text-zinc-500">
              Mobile
            </dt>
            <dd className="mt-1 font-medium text-zinc-200">
              {profile.phone || "Not added yet"}
            </dd>
          </div>
        </dl>
      </section>

      {/* Recent Orders */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-white">
            Recent Orders
          </h2>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
          >
            <span>View all orders</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#09090B] px-6 py-10 text-center space-y-3">
            <p className="text-sm text-zinc-400">
              You haven&apos;t placed an order yet.
            </p>
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 rounded-full bg-[#FAFAFA] px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#09090B] hover:bg-zinc-200 transition-colors"
            >
              <span>Explore Drops</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-2xl border border-zinc-800 bg-[#09090B]">
            {recentOrders.map((order) => (
              <Link
                key={order.id}
                href={`/account/orders/${order.order_number}`}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-[#121214] transition-colors"
              >
                <div className="space-y-1">
                  <p className="font-mono text-sm font-semibold text-white">
                    #{order.order_number}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {new Date(order.created_at).toLocaleDateString("en-IN", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <Badge variant={getOrderStatusVariant(order.status)} size="sm">
                    {order.status.replace(/_/g, " ")}
                  </Badge>
                  <span className="font-sans text-sm font-semibold text-white">
                    {formatINR(order.total_paise)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Account Shortcuts (Scan Your Story & MFA Security) */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/account/stories"
          className="flex items-start gap-4 rounded-2xl border border-zinc-800 bg-[#09090B] p-5 hover:border-zinc-700 transition-colors"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-[#121214] text-[#F59E0B]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">My Stories</h3>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Manage artwork-linked garments & SCAN YOUR STORY editions when camera lookup launches.
            </p>
          </div>
        </Link>

        <Link
          href="/account/security"
          className="flex items-start gap-4 rounded-2xl border border-zinc-800 bg-[#09090B] p-5 hover:border-zinc-700 transition-colors"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-[#121214] text-emerald-400">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Security & MFA</h3>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Configure authenticator app two-factor protection and account password settings.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
