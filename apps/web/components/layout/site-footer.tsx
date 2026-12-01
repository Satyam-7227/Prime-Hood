import Link from "next/link";
import { BrandWordmark } from "@/components/ui/brand-wordmark";
import { SITE_CONFIG } from "@/lib/config/site";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ph-graphite border-t border-ph-border text-ph-muted">
      <div className="container-ph py-12 md:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {/* Brand Column */}
          <div className="space-y-4">
            <Link href="/" className="inline-block">
              <BrandWordmark size="md" />
            </Link>
            <p className="text-sm text-ph-muted leading-relaxed max-w-xs">
              {SITE_CONFIG.tagline}
            </p>
            <p className="text-xs text-ph-subtle">
              Support:{" "}
              <a
                href={`mailto:${SITE_CONFIG.supportEmail}`}
                className="text-ph-muted hover:text-white transition-colors underline underline-offset-4"
              >
                {SITE_CONFIG.supportEmail}
              </a>
            </p>
            {SITE_CONFIG.social.instagram ? (
              <div className="pt-1">
                <a
                  href={SITE_CONFIG.social.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs uppercase tracking-wider text-ph-muted hover:text-white transition-colors"
                >
                  Instagram
                </a>
              </div>
            ) : null}
          </div>

          {/* Link Columns */}
          {SITE_CONFIG.footerColumns.map((column) => (
            <div key={column.heading} className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-white">
                {column.heading}
              </h2>
              <ul className="space-y-2.5">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.label}`}>
                    <Link
                      href={link.href}
                      className="text-sm text-ph-muted hover:text-white transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Copyright Strip */}
        <div className="mt-12 pt-8 border-t border-ph-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-ph-subtle">
          <p>
            &copy; {year} {SITE_CONFIG.brandName}. All rights reserved.
          </p>
          <p className="tracking-wider uppercase">India-Made Streetwear</p>
        </div>
      </div>
    </footer>
  );
}
