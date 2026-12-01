import { SITE_CONFIG } from "@/lib/config/site";

export function AnnouncementBar() {
  if (!SITE_CONFIG.announcementText) {
    return null;
  }

  return (
    <div
      data-testid="announcement-bar"
      className="bg-ph-graphite border-b border-ph-border text-ph-muted text-[10px] sm:text-[11px] font-medium tracking-[0.12em] sm:tracking-[0.16em] uppercase text-center py-2 px-4 leading-relaxed"
    >
      <p>{SITE_CONFIG.announcementText}</p>
    </div>
  );
}
