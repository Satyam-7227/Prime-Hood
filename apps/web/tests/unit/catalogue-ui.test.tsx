import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddToCartButton } from "@/app/(store)/products/[slug]/add-to-cart-button";
import { ProductGallery } from "@/components/product/product-gallery";
import { SearchBar } from "@/components/catalogue/search-bar";
import { CatalogueToolbar } from "@/components/catalogue/catalogue-toolbar";
import { CatalogueFiltersSidebar } from "@/components/catalogue/catalogue-filters";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/collections/the-originals",
  useSearchParams: () => new URLSearchParams(""),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    onClick?: React.MouseEventHandler<HTMLAnchorElement>;
    [key: string]: unknown;
  }) => (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
      }}
      {...props}
    >
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    fill,
    priority,
    ...props
  }: {
    src: string;
    alt: string;
    fill?: boolean;
    priority?: boolean;
    [key: string]: unknown;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      data-fill={fill ? "true" : undefined}
      data-priority={priority ? "true" : undefined}
      {...props}
    />
  ),
}));

beforeEach(() => {
  mockPush.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("AddToCartButton (PDP Variant Selector)", () => {
  const sampleVariants = [
    {
      id: "var-blk-s",
      sku: "PHT-BLK-S",
      size: "S",
      colour: "Black",
      fit: "Oversized",
      pricePaise: 99900,
      compareAtPaise: 149900,
      ats: 0, // Out of stock
    },
    {
      id: "var-blk-m",
      sku: "PHT-BLK-M",
      size: "M",
      colour: "Black",
      fit: "Oversized",
      pricePaise: 99900,
      compareAtPaise: 149900,
      ats: 2, // Low stock
    },
    {
      id: "var-wht-m",
      sku: "PHT-WHT-M",
      size: "M",
      colour: "White",
      fit: "Oversized",
      pricePaise: 109900,
      compareAtPaise: null,
      ats: 12, // In stock
    },
  ];

  it("disables unavailable sizes and updates stock badge, SKU, and price upon variant selection", async () => {
    const user = userEvent.setup();
    render(
      <AddToCartButton
        productId="prod-1"
        productSlug="prime-tee"
        variants={sampleVariants}
        availableSizes={["S", "M"]}
        availableColours={["Black", "White"]}
        fallbackPricePaise={99900}
        fallbackCompareAtPaise={149900}
      />
    );

    // Out-of-stock Black S must be disabled
    const sizeS = screen.getByRole("button", { name: /Size S unavailable/i });
    expect(sizeS).toBeDisabled();

    // Select Black M (ats = 2 -> Low stock)
    await user.click(screen.getByRole("button", { name: "Select size M" }));
    expect(screen.getByText(/Low stock · 2 left/i)).toBeInTheDocument();
    expect(screen.getByText("PHT-BLK-M")).toBeInTheDocument();
    expect(screen.getByText("₹999")).toBeInTheDocument();

    // Switch colour to White -> M remains in stock with updated SKU & price
    await user.click(screen.getByRole("button", { name: "White" }));
    expect(screen.getByText("In stock")).toBeInTheDocument();
    expect(screen.getByText("PHT-WHT-M")).toBeInTheDocument();
    expect(screen.getByText("₹1,099")).toBeInTheDocument();
  });

  it("submits selected variantId and handles 200 success and 401 guest responses honestly", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, cartId: "c1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "No session" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(
      <AddToCartButton
        productId="prod-1"
        productSlug="prime-tee"
        variants={sampleVariants}
        availableSizes={["S", "M"]}
        availableColours={["Black", "White"]}
        fallbackPricePaise={99900}
      />
    );

    const cta = screen.getByRole("button", { name: /Select a size/i });
    expect(cta).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Select size M" }));
    await user.click(screen.getByRole("button", { name: /Add to Bag/i }));

    await waitFor(() => {
      expect(screen.getByText("Added to your shopping bag.")).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /View Bag/i })).toHaveAttribute("href", "/cart");
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/cart/add",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ variantId: "var-blk-m", quantity: 1 }),
      })
    );

    // Second click gets 401 -> honest sign-in link
    await user.click(screen.getByRole("button", { name: /Add to Bag/i }));
    await waitFor(() => {
      expect(screen.getByText(/Sign in to save items to your bag/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /Sign in/i })).toHaveAttribute(
      "href",
      "/login?redirectTo=%2Fproducts%2Fprime-tee"
    );
  });
});

describe("ProductGallery", () => {
  it("renders main image and switches when clicking thumbnails", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <ProductGallery
        productName="Monolith Hoodie"
        media={[
          {
            id: "m1",
            storageKey: "front.jpg",
            altText: "Front angle",
            sortOrder: 0,
            mediaType: "image",
            variantId: null,
          },
          {
            id: "m2",
            storageKey: "back.jpg",
            altText: "Back artwork",
            sortOrder: 1,
            mediaType: "image",
            variantId: null,
          },
        ]}
        activeMediaId="m1"
        onSelectMedia={onSelect}
      />
    );

    const thumb2 = screen.getByRole("button", {
      name: "View image 2 of Monolith Hoodie",
    });
    await user.click(thumb2);
    expect(onSelect).toHaveBeenCalledWith("m2");
  });
});

describe("SearchBar & Catalogue Controls", () => {
  it("submits and clears search queries cleanly", async () => {
    const user = userEvent.setup();
    render(<SearchBar initialQuery="" />);

    const input = screen.getByRole("searchbox", { name: "Search products" });
    await user.type(input, "oversized tee");
    await user.click(screen.getByRole("button", { name: "Search" }));

    expect(mockPush).toHaveBeenCalledWith("/search?q=oversized%20tee");

    await user.click(screen.getByRole("button", { name: "Clear search query" }));
    expect(mockPush).toHaveBeenCalledWith("/search");
  });

  it("updates URL query params on sort and size filter clicks", async () => {
    const user = userEvent.setup();

    render(
      <>
        <CatalogueToolbar
          totalCount={4}
          visibleCount={4}
          page={1}
          pageSize={12}
          filters={{ sort: "featured" }}
          hasFilterOptions={true}
        />
        <CatalogueFiltersSidebar
          options={{
            sizes: [{ value: "M", hasStock: true }],
            colours: [{ value: "Black", hasStock: true }],
            minPricePaise: 99900,
            maxPricePaise: 299900,
          }}
          filters={{}}
        />
      </>
    );

    await user.selectOptions(screen.getByLabelText("Sort"), "price-asc");
    expect(mockPush).toHaveBeenCalledWith("/collections/the-originals?sort=price-asc", {
      scroll: false,
    });

    await user.click(screen.getByRole("button", { name: "M" }));
    expect(mockPush).toHaveBeenCalledWith("/collections/the-originals?size=M", {
      scroll: false,
    });
  });
});
