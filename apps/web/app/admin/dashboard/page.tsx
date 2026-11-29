import { createAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/utils/index";
import { requireAdmin } from "../_lib/require-admin";

async function loadDashboardMetrics() {
  const adminDb = createAdminClient();
  const thirtyDaysAgo = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  const [ordersResult, pendingPayments, lowStock] = await Promise.all([
    adminDb
      .from("orders")
      .select("id, total_paise, status, created_at")
      .gte("created_at", thirtyDaysAgo),
    adminDb
      .from("orders")
      .select("id", { count: "exact" })
      .eq("status", "pending_payment"),
    adminDb
      .from("inventory_balances")
      .select("variant_id, on_hand, reserved, safety_stock"),
  ]);

  return { ordersResult, pendingPayments, lowStock };
}

export default async function AdminDashboard() {
  await requireAdmin();

  const { ordersResult, pendingPayments, lowStock } =
    await loadDashboardMetrics();

  const orders = ordersResult.data ?? [];
  const totalRevenuePaise = orders
    .filter((o) => o.status === "paid" || o.status === "fulfilled")
    .reduce((sum, o) => sum + (o.total_paise ?? 0), 0);
  const totalOrders = orders.length;
  const pendingCount = pendingPayments.count ?? 0;
  const lowStockCount = (lowStock.data ?? []).filter(
    (b) => Math.max(0, b.on_hand - b.reserved) <= b.safety_stock
  ).length;

  const stats = [
    { label: "Revenue (30d)", value: formatINR(totalRevenuePaise), color: "text-green-400" },
    { label: "Orders (30d)", value: totalOrders.toString(), color: "text-white" },
    { label: "Pending Payment", value: pendingCount.toString(), color: pendingCount > 0 ? "text-yellow-400" : "text-white" },
    { label: "Low Stock SKUs", value: lowStockCount.toString(), color: lowStockCount > 0 ? "text-red-400" : "text-white" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-sm text-zinc-400 mt-1">Last 30 days overview</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-zinc-900 rounded-lg p-5 border border-zinc-800">
            <p className="text-xs text-zinc-500 uppercase tracking-wide">{stat.label}</p>
            <p className={`text-2xl font-bold mt-2 ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Alerts */}
      {(pendingCount > 0 || lowStockCount > 0) && (
        <div className="space-y-2">
          {pendingCount > 0 && (
            <div className="bg-yellow-950 border border-yellow-800 text-yellow-300 text-sm px-4 py-3 rounded-md">
              ⚠️ {pendingCount} order(s) have pending payment — check for webhook issues or delayed reconciliation.
            </div>
          )}
          {lowStockCount > 0 && (
            <div className="bg-red-950 border border-red-800 text-red-300 text-sm px-4 py-3 rounded-md">
              🔴 {lowStockCount} SKU(s) are at or below safety stock threshold.
            </div>
          )}
        </div>
      )}

      {/* Recent Orders */}
      <div className="bg-zinc-900 rounded-lg border border-zinc-800">
        <div className="px-5 py-4 border-b border-zinc-800">
          <h2 className="text-sm font-semibold text-white">Recent Orders (30d)</h2>
        </div>
        <div className="divide-y divide-zinc-800">
          {orders.slice(0, 10).map((order) => (
            <div key={order.id} className="px-5 py-3 flex items-center justify-between text-sm">
              <span className="text-zinc-400 font-mono text-xs">{order.id.slice(0, 8)}…</span>
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                order.status === "paid" ? "bg-green-900 text-green-300"
                : order.status === "pending_payment" ? "bg-yellow-900 text-yellow-300"
                : order.status === "fulfilled" ? "bg-blue-900 text-blue-300"
                : "bg-zinc-800 text-zinc-400"
              }`}>
                {order.status}
              </span>
              <span className="text-white font-medium">{formatINR(order.total_paise)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
