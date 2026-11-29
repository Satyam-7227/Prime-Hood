import { requireAdmin } from "../_lib/require-admin";
import { AdminSectionStub } from "../_components/admin-section-stub";

export default async function AdminStoriesPage() {
  await requireAdmin("stories:moderate");
  return (
    <AdminSectionStub
      title="Stories & Scanner Registry"
      description="Canonical artwork registry, per-item signatures, moderation queue, and reports."
      sprintTarget="Sprint 7"
    />
  );
}
