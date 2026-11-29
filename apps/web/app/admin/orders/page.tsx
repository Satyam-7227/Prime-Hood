import { requireAdmin } from "../_lib/require-admin";
import { AdminSectionStub } from "../_components/admin-section-stub";

export default async function AdminOrdersPage() {
  await requireAdmin("orders:read");
  return (
    <AdminSectionStub
      title="Orders & Fulfilment"
      description="Order timeline, Shiprocket dispatch, tracking labels, cancellations, and returns."
      sprintTarget="Sprint 6"
    />
  );
}
