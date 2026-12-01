import Link from "next/link";
import { ArrowRight, Shirt, ScanSearch, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SCAN_STEPS = [
  {
    step: "01",
    title: "Wear the printed artwork",
    description:
      "Every graphic printed on a PRIME.HOOD T-shirt or hoodie is designed to act as its own visual marker — no QR codes or tags needed.",
    icon: Shirt,
  },
  {
    step: "02",
    title: "Scan the art directly (upcoming)",
    description:
      "Once live scanning launches, you will point your camera directly at the garment artwork rather than searching for a barcode.",
    icon: ScanSearch,
  },
  {
    step: "03",
    title: "Land on the matching piece",
    description:
      "Successful artwork recognition will take you straight to the matching product page.",
    icon: ExternalLink,
  },
] as const;

export function ScanYourStoryFeature() {
  return (
    <section
      aria-labelledby="scan-story-heading"
      className="py-16 sm:py-24 bg-ph-black"
    >
      <div className="container-ph">
        <div className="bg-ph-surface border border-ph-border rounded-2xl p-6 sm:p-10 lg:p-14 space-y-10">
          {/* Header */}
          <div className="max-w-2xl space-y-4">
            <Badge variant="limited" size="md">
              Coming Soon · Artwork Scan
            </Badge>
            <h2
              id="scan-story-heading"
              className="font-sans text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-[-0.025em] leading-[1.1] text-white"
            >
              Scan your story.{" "}
              <span className="font-serif italic font-normal text-[1.08em] tracking-[-0.015em] text-ph-bone">
                No QR codes.
              </span>
            </h2>
            <p className="text-[15px] sm:text-base text-ph-muted leading-[1.7]">
              Soon, you will be able to scan the actual artwork printed on your
              PRIME.HOOD T-shirt or hoodie — never a QR code — to jump directly
              to the matching product page.
            </p>
          </div>

          {/* 3-Step Flow */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SCAN_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="bg-ph-graphite border border-ph-border rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-10 w-10 rounded-lg bg-ph-surface border border-ph-border flex items-center justify-center text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-sans text-[11px] font-medium tracking-[0.16em] text-ph-subtle">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-sans text-base font-semibold tracking-[-0.01em] text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm text-ph-muted leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Availability Notice & CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-ph-border">
            <p className="text-xs text-ph-muted">
              Live camera artwork recognition is currently in development and not active yet.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Link
                href="/scan"
                className={cn(
                  buttonVariants({ variant: "primary", size: "md" }),
                  "gap-2"
                )}
              >
                <span>Preview Scan Experience</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/collections"
                className={buttonVariants({ variant: "secondary", size: "md" })}
              >
                Explore Apparel
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
