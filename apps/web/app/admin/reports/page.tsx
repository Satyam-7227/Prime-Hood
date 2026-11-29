import { requireAdmin } from "../_lib/require-admin";
import { AdminSectionStub } from "../_components/admin-section-stub";

export default async function AdminReportsPage() {
  await requireAdmin("reports:read");
  return (
    <AdminSectionStub
      title="Reports & Reconciliation"
      description="Sales, GST summary, inventory valuation, and daily Razorpay settlement reports."
      sprintTarget="Sprint 8"
    />
  );
}
