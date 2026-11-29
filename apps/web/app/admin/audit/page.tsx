import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../_lib/require-admin";

export default async function AdminAuditPage() {
  const { role } = await requireAdmin();
  if (role !== "owner") {
    redirect("/admin/dashboard?error=forbidden");
  }

  const adminDb = createAdminClient();
  const { data: logs } = await adminDb
    .from("audit_logs")
    .select("id, actor_id, actor_role, action, entity, entity_id, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Audit Log</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Immutable, INSERT-only ledger of privileged, inventory, payment, and story events.
        </p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-800 text-xs text-zinc-500 uppercase tracking-wider grid grid-cols-4">
          <span>Action</span>
          <span>Entity</span>
          <span>Actor Role</span>
          <span>Timestamp</span>
        </div>
        {!logs || logs.length === 0 ? (
          <div className="px-5 py-8 text-sm text-zinc-500 text-center">
            No audit events recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {logs.map((entry) => (
              <div key={entry.id} className="px-5 py-3 text-xs grid grid-cols-4 items-center">
                <span className="font-mono text-zinc-200">{entry.action}</span>
                <span className="text-zinc-400">
                  {entry.entity}
                  {entry.entity_id ? ` (${entry.entity_id.slice(0, 8)}…)` : ""}
                </span>
                <span className="text-zinc-400 uppercase">{entry.actor_role ?? "system"}</span>
                <span className="text-zinc-500">
                  {new Date(entry.created_at).toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
