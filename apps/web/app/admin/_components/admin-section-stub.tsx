interface AdminSectionStubProps {
  title: string;
  description: string;
  sprintTarget: string;
}

export function AdminSectionStub({
  title,
  description,
  sprintTarget,
}: AdminSectionStubProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        <p className="text-sm text-zinc-400 mt-1">{description}</p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-8 text-sm text-zinc-400">
        RBAC gate and audit infrastructure active. Full operational UI is scheduled for{" "}
        <strong className="text-white">{sprintTarget}</strong>.
      </div>
    </div>
  );
}
