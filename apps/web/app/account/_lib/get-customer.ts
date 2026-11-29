import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function getAuthenticatedCustomer(redirectPath = "/account") {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?redirectTo=${encodeURIComponent(redirectPath)}`);
  }

  // Uses RLS-enforced client — users can only read their own row
  const { data: profile } = await supabase
    .from("users")
    .select("id, name, email, phone, created_at")
    .eq("auth_user_id", user.id)
    .single();

  if (!profile) {
    redirect("/login");
  }

  return { supabase, authUser: user, profile };
}
