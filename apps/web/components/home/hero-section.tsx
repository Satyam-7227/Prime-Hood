import Link from "next/link";
import { ArrowRight, ScanLine } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative border-b border-ph-border bg-ph-black overflow-hidden"
    >
      {/* Subtle architectural gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.05),transparent_55%)]"
      />

      <div className="container-ph relative py-14 sm:py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Editorial Copy & CTAs */}
          <div className="lg:col-span-7 space-y-6 sm:space-y-7">
            <Badge variant="outline" size="md" className="tracking-[0.14em]">
              PRIME.HOOD · India-Made Streetwear
            </Badge>

            <div className="space-y-4">
              <h1
                id="hero-heading"
                className="font-sans text-[2.35rem] sm:text-5xl lg:text-[3.45rem] xl:text-[3.85rem] font-semibold tracking-[-0.03em] leading-[1.05] text-white"
              >
                Minimalist silhouettes.
                <br />
                <span className="font-serif italic font-normal text-[1.08em] tracking-[-0.015em] text-ph-bone">
                  Bold Indian streetwear.
                </span>
              </h1>
              <p className="text-[15px] sm:text-[17px] text-ph-muted max-w-xl leading-relaxed">
                Designed with editorial precision in India. Every garment carries original
                printed artwork you can scan directly — without QR codes — to reach its piece.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
              <Link
                href="/collections"
                className={cn(
                  buttonVariants({ variant: "primary", size: "lg" }),
                  "gap-2.5"
                )}
              >
                <span>Shop Now</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/scan"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "gap-2.5"
                )}
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                <span>Scan Your Story</span>
              </Link>
            </div>
          </div>

          {/* Lookbook / Artwork Viewfinder Frame */}
          <div className="lg:col-span-5">
            <div className="aspect-[4/5] max-w-md mx-auto lg:max-w-none bg-ph-graphite border border-ph-border rounded-xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
              {/* Viewfinder corner reticles */}
              <span
                aria-hidden="true"
                className="absolute top-4 left-4 h-5 w-5 border-t border-l border-zinc-600"
              />
              <span
                aria-hidden="true"
                className="absolute top-4 right-4 h-5 w-5 border-t border-r border-zinc-600"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-4 left-4 h-5 w-5 border-b border-l border-zinc-600"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-4 right-4 h-5 w-5 border-b border-r border-zinc-600"
              />

              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.14em] text-ph-subtle">
                <span>Editorial Frame</span>
                <span className="text-ph-amber font-semibold">Art-First</span>
              </div>

              <div className="my-auto py-8 text-center space-y-2.5">
                <p className="font-sans text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-white/95">
                  Wear the{" "}
                  <span className="font-serif italic font-normal text-[1.12em]">
                    artwork.
                  </span>
                </p>
                <p className="text-xs text-ph-muted max-w-xs mx-auto leading-relaxed">
                  Campaign lookbook photography loads here once official garment
                  assets are published.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.14em] text-ph-subtle border-t border-ph-border pt-4">
                <span>No QR Codes</span>
                <span>Scan Artwork → Product</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
