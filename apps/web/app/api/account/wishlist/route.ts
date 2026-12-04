import { NextResponse } from "next/server";
import { getApiCustomer, parseJsonBody } from "@/app/api/account/_auth";
import {
  formatZodValidationErrors,
  wishlistDeleteSchema,
  wishlistPostSchema,
} from "@/lib/account/validation";

export async function GET() {
  const auth = await getApiCustomer();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { data, error } = await auth.supabase
    .from("wishlists")
    .select("id, product_id, variant_id, created_at")
    .eq("user_id", auth.profile.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load saved wishlist items." },
      { status: 500 }
    );
  }

  return NextResponse.json({ items: data ?? [] });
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

  const parsed = wishlistPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodValidationErrors(parsed.error), {
      status: 400,
    });
  }

  const { productId, variantId, action } = parsed.data;

  // Guard against Postgres UNIQUE NULL duplicates on (user_id, product_id, variant_id).
  let existingQuery = auth.supabase
    .from("wishlists")
    .select("id, product_id, variant_id, created_at")
    .eq("user_id", auth.profile.id)
    .eq("product_id", productId);

  existingQuery = variantId
    ? existingQuery.eq("variant_id", variantId)
    : existingQuery.is("variant_id", null);

  const { data: existing } = await existingQuery.maybeSingle();

  if (existing) {
    if (action === "toggle") {
      const { error: deleteError } = await auth.supabase
        .from("wishlists")
        .delete()
        .eq("id", existing.id)
        .eq("user_id", auth.profile.id);

      if (deleteError) {
        return NextResponse.json(
          { error: "Could not update wishlist right now." },
          { status: 500 }
        );
      }

      return NextResponse.json({ saved: false, removedId: existing.id });
    }

    return NextResponse.json({ saved: true, item: existing });
  }

  // Verify referenced product exists and is active via RLS.
  const { data: product } = await auth.supabase
    .from("products")
    .select("id")
    .eq("id", productId)
    .maybeSingle();

  if (!product) {
    return NextResponse.json(
      { error: "Product not found or unavailable." },
      { status: 404 }
    );
  }

  const { data: created, error } = await auth.supabase
    .from("wishlists")
    .insert({
      user_id: auth.profile.id,
      product_id: productId,
      variant_id: variantId,
    })
    .select("id, product_id, variant_id, created_at")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: "Could not save item to wishlist right now." },
      { status: 500 }
    );
  }

  return NextResponse.json({ saved: true, item: created }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await getApiCustomer();
  if ("errorResponse" in auth) return auth.errorResponse;

  const url = new URL(request.url);
  const queryPayload = {
    id: url.searchParams.get("id") ?? undefined,
    productId: url.searchParams.get("productId") ?? undefined,
    variantId: url.searchParams.get("variantId") ?? undefined,
  };

  const bodyPayload =
    !queryPayload.id && !queryPayload.productId
      ? await parseJsonBody(request)
      : queryPayload;

  const parsed = wishlistDeleteSchema.safeParse(bodyPayload ?? {});
  if (!parsed.success) {
    return NextResponse.json(formatZodValidationErrors(parsed.error), {
      status: 400,
    });
  }

  let deleteQuery = auth.supabase
    .from("wishlists")
    .delete()
    .eq("user_id", auth.profile.id);

  if (parsed.data.id) {
    deleteQuery = deleteQuery.eq("id", parsed.data.id);
  } else if (parsed.data.productId) {
    deleteQuery = deleteQuery.eq("product_id", parsed.data.productId);
    if (parsed.data.variantId) {
      deleteQuery = deleteQuery.eq("variant_id", parsed.data.variantId);
    }
  }

  const { data: removed, error } = await deleteQuery.select("id");

  if (error) {
    return NextResponse.json(
      { error: "Could not remove item from wishlist." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    removedIds: (removed ?? []).map((row) => row.id),
  });
}
