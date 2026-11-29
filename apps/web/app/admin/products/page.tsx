import { requireAdmin } from "../_lib/require-admin";
import { AdminSectionStub } from "../_components/admin-section-stub";

export default async function AdminProductsPage() {
  await requireAdmin("products:read");
  return (
    <AdminSectionStub
      title="Products & Catalogue"
      description="Create and manage products, variants, SKUs, media assets, and GST categories."
      sprintTarget="Sprint 2"
    />
  );
}
