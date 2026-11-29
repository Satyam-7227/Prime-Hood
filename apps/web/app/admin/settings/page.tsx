import { redirect } from "next/navigation";
import { requireAdmin } from "../_lib/require-admin";
import { AdminSectionStub } from "../_components/admin-section-stub";

export default async function AdminSettingsPage() {
  const { role } = await requireAdmin();
  if (role !== "owner") {
    redirect("/admin/dashboard?error=forbidden");
  }

  return (
    <AdminSectionStub
      title="Platform Settings"
      description="Tax rules, shipping thresholds, policy links, and operational configuration."
      sprintTarget="Sprint 8"
    />
  );
}
