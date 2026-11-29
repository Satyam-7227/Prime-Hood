import { requireAdmin } from "../_lib/require-admin";
import { AdminSectionStub } from "../_components/admin-section-stub";

export default async function AdminCustomersPage() {
  await requireAdmin("customers:read");
  return (
    <AdminSectionStub
      title="Customers"
      description="Customer profiles, verified order history, and support interactions."
      sprintTarget="Sprint 3"
    />
  );
}
