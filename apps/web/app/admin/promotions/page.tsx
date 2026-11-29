import { requireAdmin } from "../_lib/require-admin";
import { AdminSectionStub } from "../_components/admin-section-stub";

export default async function AdminPromotionsPage() {
  await requireAdmin("promotions:*");
  return (
    <AdminSectionStub
      title="Promotions & Coupons"
      description="Coupon creation, usage caps, minimum order rules, and validity windows."
      sprintTarget="Sprint 4"
    />
  );
}
