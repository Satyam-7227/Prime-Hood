import type { Metadata } from "next";
import Link from "next/link";
import { ScanSearch, ShieldCheck, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BrandWordmark } from "@/components/ui/brand-wordmark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Scan Your Story",
  description:
    "Scan the printed artwork on your PRIME.HOOD garment — coming soon.",
  robots: { index: false },
};

export default function ScanPage() {
  return (
    <div className="bg-ph-black text-ph-text px-4 py-14 sm:py-20">
      <div className="max-w-xl mx-auto text-center space-y-6">
        <div className="flex justify-center">
          <Badge variant="limited" size="md">
            Coming Soon · In Development
          </Badge>
        </div>

        <div className="space-y-3">
          <BrandWordmark size="sm" className="opacity-80" />
          <h1 className="font-sans text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-white">
            Scan your story.{" "}
            <span className="font-serif italic font-normal text-[1.08em] text-ph-bone">
              No QR codes.
            </span>
          </h1>
          <p className="text-sm sm:text-base text-ph-muted leading-relaxed">
            Live camera artwork scanning is not active yet. Once launched, you will
            point your camera directly at the printed artwork on your T-shirt or hoodie
            to go straight to the matching product page.
          </p>
        </div>

        {/* Honest Preview Frame (Non-interactive stub) */}
        <div className="bg-ph-surface border border-ph-border rounded-xl overflow-hidden">
          <div className="aspect-[4/3] flex flex-col items-center justify-center gap-4 p-8">
            <div className="w-16 h-16 rounded-full border border-ph-border bg-ph-graphite flex items-center justify-center text-ph-muted">
              <ScanSearch className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <p className="text-sm font-semibold text-white">
                Artwork recognition is not live yet
              </p>
              <p className="text-xs text-ph-muted leading-relaxed">
                We are preparing the artwork-matching catalogue before activating
                in-browser camera scanning. No camera permission is requested right now.
              </p>
            </div>
            <Link
              href="/collections"
              className={cn(
                buttonVariants({ variant: "primary", size: "sm" }),
                "gap-2 mt-2"
              )}
            >
              <span>Browse Collections</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Privacy Commitment */}
        <div className="bg-ph-graphite border border-ph-border rounded-lg p-5 text-left text-sm text-ph-muted flex items-start gap-3">
          <ShieldCheck
            className="h-5 w-5 text-ph-subtle shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold text-white text-xs uppercase tracking-wider">
              Camera Access &amp; Privacy
            </p>
            <p className="text-xs leading-relaxed">
              When activated, your camera will only be used to recognize garment artwork.
              No images are stored without your explicit consent.
            </p>
          </div>
        </div>

        <div className="text-xs text-ph-subtle space-y-1 pt-2">
          <p>
            Need assistance?{" "}
            <Link href="/contact" className="text-ph-muted hover:text-white underline">
              Contact support
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
