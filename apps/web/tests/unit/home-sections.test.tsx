import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { HeroSection } from "@/components/home/hero-section";
import { CollectionsGrid } from "@/components/home/collections-grid";
import { LatestProducts } from "@/components/home/latest-products";
import { BrandPhilosophy } from "@/components/home/brand-philosophy";
import { ScanYourStoryFeature } from "@/components/home/scan-your-story-feature";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    fill,
    ...props
  }: {
    src: string;
    alt: string;
    fill?: boolean;
    [key: string]: unknown;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} data-fill={fill ? "true" : undefined} {...props} />
  ),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("HeroSection", () => {
  it("renders editorial H1, PRIME.HOOD badge, and primary CTAs", () => {
    render(<HeroSection />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(/Minimalist silhouettes\./i);
    expect(heading).toHaveTextContent(/Bold Indian streetwear\./i);
    expect(screen.getByText(/PRIME\.HOOD/i)).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Shop Now/i })).toHaveAttribute(
      "href",
      "/collections"
    );
    expect(screen.getByRole("link", { name: /Scan Your Story/i })).toHaveAttribute(
      "href",
      "/scan"
    );
  });
});

describe("CollectionsGrid", () => {
  it("renders an honest empty state when no collections exist", () => {
    render(<CollectionsGrid collections={[]} />);
    expect(screen.getByText(/Collections Dropping Soon/i)).toBeInTheDocument();
  });

  it("renders real collection items linking to collection detail pages", () => {
    render(
      <CollectionsGrid
        collections={[
          {
            id: "col-1",
            name: "Core Monolith",
            slug: "core-monolith",
            description: "Heavyweight minimalist drops.",
            image_key: null,
          },
        ]}
      />
    );

    const cardLink = screen.getByRole("link", { name: /Core Monolith/i });
    expect(cardLink).toHaveAttribute("href", "/collections/core-monolith");
    expect(screen.getByText("Heavyweight minimalist drops.")).toBeInTheDocument();
  });
});

describe("LatestProducts and ProductCard", () => {
  it("renders an honest empty state when no products exist", () => {
    render(<LatestProducts products={[]} />);
    expect(screen.getByText(/New Drops Dropping Soon/i)).toBeInTheDocument();
  });

  it("renders real product pricing, stock badge, and Supabase image URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");

    render(
      <LatestProducts
        products={[
          {
            id: "prod-1",
            name: "Monolith Oversized Tee",
            slug: "monolith-oversized-tee",
            category: "Tees",
            pricePaise: 199900,
            compareAtPaise: 249900,
            coverStorageKey: "products/monolith.jpg",
            coverAlt: "Monolith Tee front",
            hasStock: true,
            variantCount: 3,
          },
          {
            id: "prod-2",
            name: "Nocturne Hoodie",
            slug: "nocturne-hoodie",
            category: "Hoodies",
            pricePaise: 349900,
            compareAtPaise: null,
            coverStorageKey: null,
            coverAlt: null,
            hasStock: false,
            variantCount: 1,
          },
        ]}
      />
    );

    const firstLink = screen.getByRole("link", { name: /Monolith Oversized Tee/i });
    expect(firstLink).toHaveAttribute("href", "/products/monolith-oversized-tee");
    expect(screen.getByText("₹1,999")).toBeInTheDocument();
    expect(screen.getByText("₹2,499")).toBeInTheDocument();
    expect(screen.getByText("3 variants")).toBeInTheDocument();
    expect(screen.getByAltText("Monolith Tee front")).toHaveAttribute(
      "src",
      "https://example.supabase.co/storage/v1/object/public/product-assets/products/monolith.jpg"
    );

    const secondLink = screen.getByRole("link", { name: /Nocturne Hoodie/i });
    expect(secondLink).toHaveAttribute("href", "/products/nocturne-hoodie");
    expect(screen.getByText("Sold Out")).toBeInTheDocument();
  });
});

describe("BrandPhilosophy", () => {
  it("renders editorial headings without unverified shipping promises", () => {
    const { container } = render(<BrandPhilosophy />);
    expect(
      screen.getByRole("heading", { name: /Built With Restraint/i })
    ).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/499|free shipping/i);
  });
});

describe("ScanYourStoryFeature", () => {
  it("explains artwork-based scanning (not QR codes), matching product page flow, and coming-soon status", () => {
    render(<ScanYourStoryFeature />);
    expect(
      screen.getByRole("heading", { name: /Scan your story\. No QR codes\./i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Coming Soon · Artwork Scan/i)).toBeInTheDocument();
    expect(
      screen.getByText(/scan the actual artwork printed on your PRIME\.HOOD T-shirt or hoodie/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/take you straight to the matching product page/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/currently in development and not active yet/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Preview Scan Experience/i })
    ).toHaveAttribute("href", "/scan");
  });
});
