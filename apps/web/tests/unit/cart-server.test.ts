import { describe, expect, it } from "vitest";
import { NextResponse } from "next/server";
import {
  PH_SESSION_COOKIE,
  attachGuestSessionCookie,
  clearGuestSessionCookie,
  computeMergedQuantity,
  createGuestSessionToken,
  isValidGuestSessionToken,
  summarizeCartPayload,
} from "@/lib/cart/server";
import type { CartItemDTO } from "@/lib/cart/types";

function makeItem(overrides: Partial<CartItemDTO> = {}): CartItemDTO {
  const unitPricePaise = overrides.unitPricePaise ?? 199900;
  const quantity = overrides.quantity ?? 1;
  return {
    id: "550e8400-e29b-41d4-a716-446655440001",
    variantId: "550e8400-e29b-41d4-a716-446655440010",
    productId: "550e8400-e29b-41d4-a716-446655440100",
    productName: "Obsidian Heavy Hoodie",
    productSlug: "obsidian-heavy-hoodie",
    sku: "PHH-OBS-L",
    size: "L",
    colour: "Obsidian",
    fit: "Oversized",
    quantity,
    unitPricePaise,
    compareAtPaise: null,
    lineTotalPaise: unitPricePaise * quantity,
    imageUrl: null,
    availableStock: 10,
    maxQuantity: 10,
    status: "ok",
    ...overrides,
  };
}

describe("Guest session tokens & HTTP-only ph_session cookie", () => {
  it("generates valid UUID guest session tokens and rejects malformed tokens", () => {
    const token = createGuestSessionToken();
    expect(isValidGuestSessionToken(token)).toBe(true);
    expect(isValidGuestSessionToken("")).toBe(false);
    expect(isValidGuestSessionToken("not-a-valid-token")).toBe(false);
    expect(isValidGuestSessionToken(null)).toBe(false);
  });

  it("sets and clears ph_session HTTP-only cookie securely", () => {
    const res = NextResponse.json({ ok: true });
    const token = createGuestSessionToken();
    attachGuestSessionCookie(res, token);

    const cookie = res.cookies.get(PH_SESSION_COOKIE);
    expect(cookie?.value).toBe(token);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.path).toBe("/");

    clearGuestSessionCookie(res);
    const cleared = res.cookies.get(PH_SESSION_COOKIE);
    expect(cleared?.value).toBe("");
    expect(cleared?.maxAge).toBe(0);
  });
});

describe("computeMergedQuantity", () => {
  it("sums existing user quantity and guest quantity within stock and limit", () => {
    expect(computeMergedQuantity(2, 3, 12)).toBe(5);
    expect(computeMergedQuantity(4, 5, 6)).toBe(6);
    expect(computeMergedQuantity(6, 7, 25)).toBe(10);
    expect(computeMergedQuantity(2, 2, 0)).toBe(0);
  });
});

describe("summarizeCartPayload", () => {
  it("computes subtotal in paise and marks valid carts checkoutReady", () => {
    const cart = summarizeCartPayload(
      "cart-1",
      [
        makeItem({ quantity: 2, unitPricePaise: 149900 }),
        makeItem({ id: "line-2", variantId: "v2", quantity: 1, unitPricePaise: 249900 }),
      ],
      { isAuthenticated: true, checkoutAvailable: false }
    );

    expect(cart.totalQuantity).toBe(3);
    expect(cart.subtotalPaise).toBe(2 * 149900 + 249900);
    expect(cart.hasUnavailableItems).toBe(false);
    expect(cart.hasInsufficientStock).toBe(false);
    expect(cart.checkoutReady).toBe(true);
  });

  it("blocks checkoutReady when an item is unavailable or out of stock", () => {
    const cartWithOos = summarizeCartPayload(
      "cart-1",
      [
        makeItem({ quantity: 2, unitPricePaise: 100000, status: "ok" }),
        makeItem({
          id: "line-2",
          variantId: "v2",
          quantity: 1,
          unitPricePaise: 150000,
          availableStock: 0,
          status: "out_of_stock",
        }),
      ],
      { isAuthenticated: true }
    );

    expect(cartWithOos.hasInsufficientStock).toBe(true);
    expect(cartWithOos.checkoutReady).toBe(false);

    const cartWithUnavailable = summarizeCartPayload(
      "cart-1",
      [
        makeItem({ quantity: 1, unitPricePaise: 100000, status: "ok" }),
        makeItem({
          id: "line-3",
          variantId: "v3",
          quantity: 1,
          unitPricePaise: 99900,
          status: "unavailable",
        }),
      ],
      { isAuthenticated: false }
    );

    expect(cartWithUnavailable.hasUnavailableItems).toBe(true);
    expect(cartWithUnavailable.subtotalPaise).toBe(100000);
    expect(cartWithUnavailable.checkoutReady).toBe(false);
  });
});
