import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CartProvider } from "@/components/cart/cart-provider";
import { BagDrawer } from "@/components/cart/bag-drawer";
import { CartPageClient } from "@/components/cart/cart-page-client";
import { HeaderBagButton } from "@/components/layout/header-bag-button";
import { AddToCartButton } from "@/app/(store)/products/[slug]/add-to-cart-button";
import type { CartPayload } from "@/lib/cart/types";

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

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
    },
  }),
}));

const POPULATED_CART: CartPayload = {
  cartId: "550e8400-e29b-41d4-a716-446655440999",
  isAuthenticated: false,
  checkoutAvailable: false,
  checkoutReady: true,
  totalQuantity: 2,
  subtotalPaise: 399800,
  hasUnavailableItems: false,
  hasInsufficientStock: false,
  items: [
    {
      id: "550e8400-e29b-41d4-a716-446655440001",
      variantId: "550e8400-e29b-41d4-a716-446655440010",
      productId: "550e8400-e29b-41d4-a716-446655440100",
      productName: "Obsidian Heavy Hoodie",
      productSlug: "obsidian-heavy-hoodie",
      sku: "PHH-OBS-L",
      size: "L",
      colour: "Obsidian",
      fit: "Oversized",
      quantity: 2,
      unitPricePaise: 199900,
      compareAtPaise: null,
      lineTotalPaise: 399800,
      imageUrl: null,
      availableStock: 6,
      maxQuantity: 6,
      status: "ok",
    },
  ],
};

describe("HeaderBagButton & BagDrawer", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("displays real bag count badge and opens/closes accessible drawer with Escape and focus restore", async () => {
    const user = userEvent.setup();
    render(
      <CartProvider initialCart={POPULATED_CART} disableInitialFetch>
        <HeaderBagButton />
        <BagDrawer />
      </CartProvider>
    );

    const trigger = screen.getByRole("button", { name: "Shopping Bag (2 items)" });
    expect(screen.getByTestId("header-bag-count")).toHaveTextContent("2");

    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Shopping Bag" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("Obsidian Heavy Hoodie")).toBeInTheDocument();
    expect(screen.getAllByText("₹3,998")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Sign in to Checkout" })).toHaveAttribute(
      "href",
      "/login?redirectTo=/cart"
    );

    const closeBtn = screen.getByRole("button", { name: "Close shopping bag" });
    expect(closeBtn).toHaveFocus();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Shopping Bag" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("shows checkout button only when checkoutAvailable and checkoutReady are true", async () => {
    const user = userEvent.setup();
    render(
      <CartProvider
        initialCart={{
          ...POPULATED_CART,
          isAuthenticated: true,
          checkoutAvailable: true,
          checkoutReady: true,
        }}
        disableInitialFetch
      >
        <HeaderBagButton />
        <BagDrawer />
      </CartProvider>
    );

    await user.click(screen.getByRole("button", { name: "Shopping Bag (2 items)" }));
    expect(screen.getByRole("link", { name: "Proceed to Checkout" })).toHaveAttribute(
      "href",
      "/checkout"
    );
  });

  it("updates quantity and handles API errors honestly inside drawer", async () => {
    const user = userEvent.setup();
    const updatedCart: CartPayload = {
      ...POPULATED_CART,
      totalQuantity: 3,
      subtotalPaise: 599700,
      items: [
        {
          ...POPULATED_CART.items[0],
          quantity: 3,
          lineTotalPaise: 599700,
        },
      ],
    };

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ cart: updatedCart }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Only 3 left in stock." }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(
      <CartProvider initialCart={POPULATED_CART} disableInitialFetch>
        <HeaderBagButton />
        <BagDrawer />
      </CartProvider>
    );

    await user.click(screen.getByRole("button", { name: "Shopping Bag (2 items)" }));
    await user.click(
      screen.getByRole("button", { name: "Increase quantity for Obsidian Heavy Hoodie" })
    );

    const updatedPrices = await screen.findAllByText("₹5,997");
    expect(updatedPrices).toHaveLength(2);
    expect(screen.getByTestId("header-bag-count")).toHaveTextContent("3");
    expect(fetchSpy).toHaveBeenCalledWith(
      `/api/cart/items/${POPULATED_CART.items[0].id}`,
      expect.objectContaining({ method: "PATCH" })
    );

    // Trigger 409 failure -> should show error honestly without removing item
    await user.click(
      screen.getByRole("button", { name: "Increase quantity for Obsidian Heavy Hoodie" })
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Only 3 left in stock.");
    expect(screen.getByText("Obsidian Heavy Hoodie")).toBeInTheDocument();
  });
});

describe("CartPageClient & PDP Integration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders /cart empty state and removes items cleanly", async () => {
    const user = userEvent.setup();
    const emptyAfterRemove: CartPayload = {
      ...POPULATED_CART,
      items: [],
      totalQuantity: 0,
      subtotalPaise: 0,
      checkoutReady: false,
    };

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ cart: POPULATED_CART }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ cart: emptyAfterRemove }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(
      <CartProvider initialCart={POPULATED_CART} disableInitialFetch>
        <CartPageClient />
      </CartProvider>
    );

    expect(await screen.findByText("Obsidian Heavy Hoodie")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Remove Obsidian Heavy Hoodie from bag" })
    );

    expect(await screen.findByText(/Your bag is/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse Collections" })).toHaveAttribute(
      "href",
      "/collections"
    );
  });

  it("hydrates header count and opens drawer when PDP AddToCartButton succeeds", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          cartId: POPULATED_CART.cartId,
          cart: POPULATED_CART,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <CartProvider disableInitialFetch>
        <HeaderBagButton />
        <BagDrawer />
        <AddToCartButton
          productId="550e8400-e29b-41d4-a716-446655440100"
          productSlug="obsidian-heavy-hoodie"
          variants={[
            {
              id: "550e8400-e29b-41d4-a716-446655440010",
              sku: "PHH-OBS-L",
              size: "L",
              colour: "Obsidian",
              fit: "Oversized",
              pricePaise: 199900,
              compareAtPaise: null,
              ats: 6,
            },
          ]}
          availableSizes={["L"]}
          availableColours={["Obsidian"]}
          fallbackPricePaise={199900}
        />
      </CartProvider>
    );

    await user.click(screen.getByRole("button", { name: /Add to Bag/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Shopping Bag" })).toBeInTheDocument();
    });
    expect(screen.getByTestId("header-bag-count")).toHaveTextContent("2");
  });
});
