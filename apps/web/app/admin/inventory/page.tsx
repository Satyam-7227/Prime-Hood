import { requireAdmin } from "../_lib/require-admin";
import { AdminSectionStub } from "../_components/admin-section-stub";

export default async function AdminInventoryPage() {
  await requireAdmin("inventory:*");
  return (
    <AdminSectionStub
      title="Inventory Control"
      description="Stock balances, safety stock thresholds, reservations, and immutable movement ledger."
      sprintTarget="Sprint 4"
    />
  );
}
