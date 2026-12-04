import { NextResponse } from "next/server";
import { getApiCustomer, parseJsonBody } from "@/app/api/account/_auth";
import {
  addressPatchSchema,
  formatZodValidationErrors,
  UUID_REGEX,
} from "@/lib/account/validation";

const ADDRESS_COLUMNS =
  "id, user_id, recipient, phone, line1, line2, city, state, postal_code, country, is_default, created_at";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getApiCustomer();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid address ID." }, { status: 400 });
  }

  const body = await parseJsonBody(request);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = addressPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodValidationErrors(parsed.error), {
      status: 400,
    });
  }

  const { data: existing } = await auth.supabase
    .from("addresses")
    .select("id")
    .eq("id", id)
    .eq("user_id", auth.profile.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Address not found." }, { status: 404 });
  }

  if (parsed.data.is_default === true) {
    // Clear existing default on other rows before promoting this one (`idx_addresses_default`).
    const { error: clearError } = await auth.supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", auth.profile.id)
      .eq("is_default", true)
      .neq("id", id);

    if (clearError) {
      return NextResponse.json(
        { error: "Could not switch default address. Please try again." },
        { status: 500 }
      );
    }
  }

  const { data: updated, error } = await auth.supabase
    .from("addresses")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", auth.profile.id)
    .select(ADDRESS_COLUMNS)
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: "Could not update address right now. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ address: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getApiCustomer();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid address ID." }, { status: 400 });
  }

  const { data: deleted, error } = await auth.supabase
    .from("addresses")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.profile.id)
    .select("id, is_default")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Could not remove address right now. Please try again." },
      { status: 500 }
    );
  }

  if (!deleted) {
    return NextResponse.json({ error: "Address not found." }, { status: 404 });
  }

  // Promote the newest remaining address if the default was deleted.
  if (deleted.is_default) {
    const { data: nextAddress } = await auth.supabase
      .from("addresses")
      .select("id")
      .eq("user_id", auth.profile.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (nextAddress) {
      await auth.supabase
        .from("addresses")
        .update({ is_default: true })
        .eq("id", nextAddress.id)
        .eq("user_id", auth.profile.id);
    }
  }

  return NextResponse.json({ deletedId: deleted.id });
}
