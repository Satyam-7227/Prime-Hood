import { NextResponse } from "next/server";
import { getApiCustomer, parseJsonBody } from "@/app/api/account/_auth";
import {
  formatZodValidationErrors,
  profileUpdateSchema,
} from "@/lib/account/validation";

export async function PATCH(request: Request) {
  const auth = await getApiCustomer();
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await parseJsonBody(request);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodValidationErrors(parsed.error), {
      status: 400,
    });
  }

  // Strictly update only `name` and `phone` per DB column-level GRANT (009_security_hardening.sql).
  const { data: updated, error } = await auth.supabase
    .from("users")
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone,
    })
    .eq("auth_user_id", auth.authUser.id)
    .select("id, name, email, phone, created_at")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: "Could not save your profile right now. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ profile: updated });
}
