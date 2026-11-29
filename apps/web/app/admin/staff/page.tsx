import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../_lib/require-admin";

export default async function AdminStaffPage() {
  await requireAdmin("staff:assign");

  const adminDb = createAdminClient();
  const { data: roles } = await adminDb
    .from("user_roles")
    .select("id, role, assigned_at, users!user_roles_user_id_fkey(name, email, status)")
    .order("assigned_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Staff &amp; Roles</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Role-based access control. Privileged roles (owner, admin, finance) enforce TOTP MFA.
        </p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-800 text-xs text-zinc-500 uppercase tracking-wider grid grid-cols-3">
          <span>Staff Member</span>
          <span>Role</span>
          <span>Assigned</span>
        </div>
        {!roles || roles.length === 0 ? (
          <div className="px-5 py-8 text-sm text-zinc-500 text-center">
            No staff roles assigned yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {roles.map((row) => {
              const member = Array.isArray(row.users) ? row.users[0] : row.users;
              return (
                <div key={row.id} className="px-5 py-3 text-sm grid grid-cols-3 items-center">
                  <div>
                    <p className="text-white font-medium">{member?.name ?? "Staff"}</p>
                    <p className="text-xs text-zinc-500">{member?.email ?? "—"}</p>
                  </div>
                  <span className="text-xs px-2 py-0.5 bg-zinc-800 text-zinc-200 rounded w-fit uppercase">
                    {row.role}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {new Date(row.assigned_at).toLocaleDateString("en-IN")}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
