import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasPermission } from "@/lib/auth/rbac";
import type { UserRole } from "@/lib/supabase/database.types";

const PRIVILEGED_MFA_ROLES: readonly UserRole[] = ["owner", "admin", "finance"];

export interface AdminContext {
  authUserId: string;
  userId: string;
  email: string;
  role: UserRole;
  aal: string | null;
}

/**
 * Verify staff authentication, DB role, and MFA assurance level on the server.
 * Redirects or throws cleanly if unauthorized.
 */
export async function requireAdmin(permission?: string): Promise<AdminContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?admin=1");
  }

  const adminDb = createAdminClient();
  const { data: userProfile } = await adminDb
    .from("users")
    .select("id, email, status")
    .eq("auth_user_id", user.id)
    .single();

  if (!userProfile || userProfile.status !== "active") {
    redirect("/account?error=not_authorized");
  }

  const { data: roleRows } = await adminDb
    .from("user_roles")
    .select("role")
    .eq("user_id", userProfile.id)
    .limit(1);

  const role = roleRows?.[0]?.role as UserRole | undefined;
  if (!role) {
    redirect("/account?error=not_authorized");
  }

  // Enforce TOTP MFA (AAL2) for privileged roles (owner, admin, finance)
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const currentLevel = aal?.currentLevel ?? null;
  const nextLevel = aal?.nextLevel ?? null;

  if (PRIVILEGED_MFA_ROLES.includes(role) && currentLevel !== "aal2") {
    const mode = nextLevel === "aal2" ? "mfa_challenge=1" : "mfa_enroll=1";
    redirect(`/account/security?${mode}&redirectTo=/admin/dashboard`);
  }

  if (permission && !hasPermission(role, permission)) {
    redirect("/admin/dashboard?error=forbidden");
  }

  return {
    authUserId: user.id,
    userId: userProfile.id,
    email: userProfile.email,
    role,
    aal: currentLevel,
  };
}
