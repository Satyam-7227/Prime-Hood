import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/checkout/status?orderNumber=PH-...
 *
 * Read-only authenticated status lookup strictly scoped to the owning customer.
 * Used when payment verification is pending webhook confirmation.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const orderNumber = request.nextUrl.searchParams.get("orderNumber")?.trim();
  if (!orderNumber) {
    return NextResponse.json(
      { error: "Missing orderNumber parameter." },
      { status: 400 }
    );
  }

  const adminDb = createAdminClient();
  const { data: userProfile } = await adminDb
    .from("users")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!userProfile) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const { data: order } = await adminDb
    .from("orders")
    .select("id, order_number, status, total_paise")
    .eq("order_number", orderNumber)
    .eq("user_id", userProfile.id) // IDOR protection
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const { data: payment } = await adminDb
    .from("payments")
    .select("status")
    .eq("order_id", order.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return NextResponse.json({
    orderNumber: order.order_number,
    orderStatus: order.status,
    paymentStatus: payment?.status ?? null,
    totalPaise: order.total_paise,
  });
}
