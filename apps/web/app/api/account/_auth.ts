import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export interface ApiCustomerProfile {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  created_at: string;
}

export async function getApiCustomer() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Please sign in to continue." },
        { status: 401 }
      ),
    } as const;
  }

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id, name, email, phone, created_at")
    .eq("auth_user_id", user.id)
    .single();

  if (profileError || !profile) {
    return {
      errorResponse: NextResponse.json(
        { error: "Customer profile not found." },
        { status: 404 }
      ),
    } as const;
  }

  return {
    supabase,
    authUser: user,
    profile: profile as ApiCustomerProfile,
  } as const;
}

export async function parseJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
