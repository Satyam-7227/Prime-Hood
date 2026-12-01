export function BrandPhilosophy() {
  const pillars = [
    {
      index: "01",
      title: "India-Made Craft",
      body: "Designed and manufactured in India with focused attention to proportion, print clarity, and everyday structure.",
    },
    {
      index: "02",
      title: "Restrained Form",
      body: "Clean monochrome foundations paired with deliberate graphic statements — free from disposable seasonal noise.",
    },
    {
      index: "03",
      title: "Artwork Identity",
      body: "Each graphic carries an interactive link back to the piece itself through our artwork-first SCAN YOUR STORY experience.",
    },
  ] as const;

  return (
    <section
      aria-labelledby="philosophy-heading"
      className="py-16 sm:py-24 border-y border-ph-border bg-ph-graphite"
    >
      <div className="container-ph space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
              Brand Philosophy
            </p>
            <h2
              id="philosophy-heading"
              className="font-sans text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.12] text-white"
            >
              Built with restraint.
              <br />
              <span className="font-serif italic font-normal text-[1.08em] tracking-[-0.015em] text-ph-bone">
                Worn with intent.
              </span>
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-5 text-[15px] sm:text-base text-ph-muted leading-[1.7]">
            <p>
              PRIME.HOOD bridges quiet architectural minimalism with bold urban expression.
              We treat oversized tees and hoodies not as blank merchandise, but as wearable
              editions anchored in original visual artwork.
            </p>
            <p>
              Instead of cluttering garments with noisy labels or disposable QR stickers,
              we let the artwork speak directly — connecting what you wear to the product
              and narrative behind it.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-ph-border">
          {pillars.map((pillar) => (
            <div key={pillar.index} className="space-y-2 pt-4">
              <span className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
                {pillar.index}
              </span>
              <h3 className="font-sans text-base sm:text-lg font-semibold tracking-[-0.01em] text-white">
                {pillar.title}
              </h3>
              <p className="text-sm text-ph-muted leading-relaxed">{pillar.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
