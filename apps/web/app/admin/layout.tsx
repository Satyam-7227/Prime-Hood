import { requireAdmin } from "./_lib/require-admin";
import { AdminSidebar } from "./admin-sidebar";

/**
 * Admin Layout — RBAC + MFA gate for the entire /admin section.
 *
 * Rules:
 * - Must be authenticated (proxy handles initial redirect)
 * - Must have an active user profile and a staff role in user_roles
 * - Privileged roles (owner, admin, finance) require TOTP MFA (AAL2)
 * - No public indexing (X-Robots-Tag set in next.config.ts)
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { role } = await requireAdmin();

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex">
      <AdminSidebar role={role} />
      <main className="flex-1 overflow-auto">
        <div className="p-6">{children}</div>
      </main>
    </div>
  );
}
