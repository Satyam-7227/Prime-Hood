import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import Link from "next/link";
import { formatINR } from "@/lib/utils/index";

export default async function AccountPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirectTo=/account");

  const db = createAdminClient();

  const { data: profile } = await db
    .from("users")
    .select("id, name, email, phone, created_at")
    .eq("auth_user_id", user.id)
    .single();

  if (!profile) redirect("/login");

  // Recent orders
  const { data: recentOrders } = await db
    .from("orders")
    .select("id, order_number, status, total_paise, created_at")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(5);

  const statusStyles: Record<string, string> = {
    paid: "bg-green-900 text-green-300",
    fulfilled: "bg-blue-900 text-blue-300",
    pending_payment: "bg-yellow-900 text-yellow-300",
    cancelled: "bg-zinc-800 text-zinc-400",
    refunded: "bg-purple-900 text-purple-300",
  };

  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-4xl mx-auto space-y-10">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-black">My Account</h1>
          <p className="text-zinc-400 mt-1">Welcome back, {profile.name ?? profile.email}</p>
        </div>

        {/* Quick nav */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { href: "/account/orders", label: "Orders", icon: "📦" },
            { href: "/account/addresses", label: "Addresses", icon: "📍" },
            { href: "/account/wishlist", label: "Wishlist", icon: "❤️" },
            { href: "/account/stories", label: "My Stories", icon: "🎨" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 hover:bg-zinc-800 transition-colors text-center"
            >
              <div className="text-2xl mb-2">{item.icon}</div>
              <div className="text-sm font-medium text-white">{item.label}</div>
            </Link>
          ))}
        </div>

        {/* Profile */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
          <h2 className="font-semibold text-white mb-4">Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-zinc-500">Name</span>
              <p className="text-white mt-0.5">{profile.name ?? "—"}</p>
            </div>
            <div>
              <span className="text-zinc-500">Email</span>
              <p className="text-white mt-0.5">{profile.email}</p>
            </div>
            <div>
              <span className="text-zinc-500">Phone</span>
              <p className="text-white mt-0.5">{profile.phone ?? "—"}</p>
            </div>
            <div>
              <span className="text-zinc-500">Member since</span>
              <p className="text-white mt-0.5">
                {new Date(profile.created_at).toLocaleDateString("en-IN", { year: "numeric", month: "long" })}
              </p>
            </div>
          </div>
          <div className="mt-4 flex gap-3">
            <Link href="/account/profile/edit" className="text-xs text-zinc-400 hover:text-white underline">
              Edit profile
            </Link>
            <Link href="/account/security" className="text-xs text-zinc-400 hover:text-white underline">
              Change password
            </Link>
          </div>
        </div>

        {/* Recent orders */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg">
          <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
            <h2 className="font-semibold text-white">Recent Orders</h2>
            <Link href="/account/orders" className="text-xs text-zinc-400 hover:text-white">
              View all →
            </Link>
          </div>
          {!recentOrders || recentOrders.length === 0 ? (
            <div className="px-6 py-10 text-center text-zinc-500 text-sm">
              No orders yet. <Link href="/collections" className="text-white underline">Start shopping</Link>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/account/orders/${order.order_number}`}
                  className="px-6 py-4 flex items-center justify-between hover:bg-zinc-800/50 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{order.order_number}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {new Date(order.created_at).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${statusStyles[order.status] ?? "bg-zinc-800 text-zinc-400"}`}>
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
