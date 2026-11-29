import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/inventory/[variantId]
 * Returns live ATS for a variant — used for PDP real-time stock display.
 *
 * NOTE: This is a display estimate only.
 * Final stock authority is the checkout endpoint.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ variantId: string }> }
) {
  const { variantId } = await params;

  // Basic UUID validation
  if (!/^[0-9a-f-]{36}$/i.test(variantId)) {
    return NextResponse.json({ error: "Invalid variantId" }, { status: 400 });
  }

  const db = createAdminClient();
  const { data } = await db
    .from("inventory_balances")
    .select("on_hand, reserved, safety_stock")
    .eq("variant_id", variantId)
    .single();

  if (!data) {
    return NextResponse.json({ ats: 0, status: "out_of_stock" });
  }

  const ats = Math.max(0, data.on_hand - data.reserved - data.safety_stock);
  const status =
    ats === 0 ? "out_of_stock" : ats <= 3 ? "low_stock" : "in_stock";

  return NextResponse.json(
    { ats, status },
    {
      headers: {
        // Short cache — 30s for catalogue freshness balance
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    }
  );
}
