import { NextResponse } from "next/server";
import { getApiCustomer, parseJsonBody } from "@/app/api/account/_auth";
import {
  addressInputSchema,
  formatZodValidationErrors,
} from "@/lib/account/validation";

const ADDRESS_COLUMNS =
  "id, user_id, recipient, phone, line1, line2, city, state, postal_code, country, is_default, created_at";

export async function GET() {
  const auth = await getApiCustomer();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { data, error } = await auth.supabase
    .from("addresses")
    .select(ADDRESS_COLUMNS)
    .eq("user_id", auth.profile.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load saved addresses." },
      { status: 500 }
    );
  }

  return NextResponse.json({ addresses: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await getApiCustomer();
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await parseJsonBody(request);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = addressInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodValidationErrors(parsed.error), {
      status: 400,
    });
  }

  const { count } = await auth.supabase
    .from("addresses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.profile.id);

  // Always mark a customer's very first saved address as default unless overridden later.
  const shouldBeDefault = (count ?? 0) === 0 ? true : parsed.data.is_default;

  if (shouldBeDefault) {
    // Clear existing default first to satisfy unique index `idx_addresses_default`.
    const { error: clearError } = await auth.supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", auth.profile.id)
      .eq("is_default", true);

    if (clearError) {
      return NextResponse.json(
        { error: "Could not update default address flag. Please try again." },
        { status: 500 }
      );
    }
  }

  const { data: created, error } = await auth.supabase
    .from("addresses")
    .insert({
      user_id: auth.profile.id,
      recipient: parsed.data.recipient,
      phone: parsed.data.phone,
      line1: parsed.data.line1,
      line2: parsed.data.line2,
      city: parsed.data.city,
      state: parsed.data.state,
      postal_code: parsed.data.postal_code,
      country: "IN",
      is_default: shouldBeDefault,
    })
    .select(ADDRESS_COLUMNS)
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: "Could not save address right now. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ address: created }, { status: 201 });
}
