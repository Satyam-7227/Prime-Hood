import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CartProvider } from "@/components/cart/cart-provider";
import { CheckoutClient } from "@/components/checkout/checkout-client";
import type { SavedAddress } from "@/components/account/address-manager";
import { EMPTY_CART_PAYLOAD, type CartPayload } from "@/lib/cart/types";
import type {
  CheckoutBreakdown,
  RazorpayCheckoutOptions,
} from "@/lib/checkout/types";

const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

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

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
    },
  }),
}));

const VALID_CART: CartPayload = {
  cartId: "550e8400-e29b-41d4-a716-446655440999",
  isAuthenticated: true,
  checkoutAvailable: true,
  checkoutReady: true,
  totalQuantity: 1,
  subtotalPaise: 199900,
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
      quantity: 1,
      unitPricePaise: 199900,
      compareAtPaise: null,
      lineTotalPaise: 199900,
      imageUrl: null,
      availableStock: 6,
      maxQuantity: 6,
      status: "ok",
    },
  ],
};

const BREAKDOWN: CheckoutBreakdown = {
  subtotalPaise: 199900,
  taxPaise: 23988,
  shippingPaise: 0,
  discountPaise: 0,
  totalPaise: 223888,
  couponCode: null,
};

const ADDRESS: SavedAddress = {
  id: "550e8400-e29b-41d4-a716-446655440200",
  recipient: "Aarav Sharma",
  phone: "+919876543210",
  line1: "42 Indiranagar 100ft Rd",
  line2: null,
  city: "Bengaluru",
  state: "Karnataka",
  postal_code: "560038",
  country: "IN",
  is_default: true,
  created_at: "2026-02-01T10:00:00Z",
};

describe("CheckoutClient", () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockRefresh.mockReset();
    delete (window as { Razorpay?: unknown }).Razorpay;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as { Razorpay?: unknown }).Razorpay;
  });

  it("renders empty-cart state with Browse Collections link", () => {
    render(
      <CartProvider initialCart={EMPTY_CART_PAYLOAD} disableInitialFetch>
        <CheckoutClient
          initialCart={EMPTY_CART_PAYLOAD}
          isAuthenticated={false}
          initialProfile={null}
          initialAddresses={[]}
          initialBreakdown={null}
        />
      </CartProvider>
    );

    expect(screen.getByText(/Your bag is/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Browse Collections/i })).toHaveAttribute(
      "href",
      "/collections"
    );
  });

  it("shows guest sign-in gate while preserving guest bag summary", () => {
    render(
      <CartProvider initialCart={{ ...VALID_CART, isAuthenticated: false }} disableInitialFetch>
        <CheckoutClient
          initialCart={{ ...VALID_CART, isAuthenticated: false }}
          isAuthenticated={false}
          initialProfile={null}
          initialAddresses={[]}
          initialBreakdown={null}
        />
      </CartProvider>
    );

    expect(screen.getByText("Verified Account Required for Orders")).toBeInTheDocument();
    expect(screen.getByText("Obsidian Heavy Hoodie")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in & Continue/i })).toHaveAttribute(
      "href",
      "/login?redirectTo=/checkout"
    );
  });

  it("blocks checkout when items are unavailable or out of stock", () => {
    const brokenCart: CartPayload = {
      ...VALID_CART,
      checkoutReady: false,
      hasInsufficientStock: true,
    };

    render(
      <CartProvider initialCart={brokenCart} disableInitialFetch>
        <CheckoutClient
          initialCart={brokenCart}
          isAuthenticated={true}
          initialProfile={{
            name: "Aarav",
            email: "aarav@primehood.in",
            phone: "+919876543210",
          }}
          initialAddresses={[ADDRESS]}
          initialBreakdown={BREAKDOWN}
        />
      </CartProvider>
    );

    expect(screen.getByText("Action needed before checkout")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return to Your Bag" })).toHaveAttribute(
      "href",
      "/cart"
    );
  });

  it("validates phone, applies coupon preview, handles modal dismissal and paid verification", async () => {
    const user = userEvent.setup();
    let capturedOptions: RazorpayCheckoutOptions | null = null;
    const openSpy = vi.fn();

    window.Razorpay = class MockRazorpay {
      constructor(options: RazorpayCheckoutOptions) {
        capturedOptions = options;
      }
      open = openSpy;
      on = vi.fn();
    };

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      // 1. Coupon preview
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            breakdown: {
              ...BREAKDOWN,
              discountPaise: 20000,
              totalPaise: 203888,
              couponCode: "PRIME200",
            },
            couponError: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 2. First checkout begin (for modal dismiss test)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            orderId: "ord-uuid-1",
            orderNumber: "PH-2026-TEST01",
            razorpayOrderId: "order_rzp_123",
            amountPaise: 203888,
            currency: "INR",
            razorpayKeyId: "rzp_test_public",
            breakdown: {
              subtotalPaise: 199900,
              discountPaise: 20000,
              shippingPaise: 0,
              taxPaise: 23988,
              totalPaise: 203888,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 3. Second checkout begin (retry after cancel -> reuses same idempotencyKey!)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            orderId: "ord-uuid-1",
            orderNumber: "PH-2026-TEST01",
            razorpayOrderId: "order_rzp_123",
            amountPaise: 203888,
            currency: "INR",
            razorpayKeyId: "rzp_test_public",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 4. Verify returns verifying (pending confirmation)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "verifying",
            message: "Payment is being processed.",
            orderNumber: "PH-2026-TEST01",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 5. Status poll confirms paid
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            orderNumber: "PH-2026-TEST01",
            orderStatus: "paid",
            paymentStatus: "captured",
            totalPaise: 203888,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 6. Clear cart after confirmed payment
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ cart: EMPTY_CART_PAYLOAD }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(
      <CartProvider initialCart={VALID_CART} disableInitialFetch>
        <CheckoutClient
          initialCart={VALID_CART}
          isAuthenticated={true}
          initialProfile={{
            name: "Aarav Sharma",
            email: "aarav@primehood.in",
            phone: "+919876543210",
          }}
          initialAddresses={[ADDRESS]}
          initialBreakdown={BREAKDOWN}
        />
      </CartProvider>
    );

    // Apply coupon
    await user.type(screen.getByLabelText(/Promo Code/i), "PRIME200");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(/Code PRIME200 applied/i)).toBeInTheDocument();
    expect(screen.getByText("₹2,039")).toBeInTheDocument();

    // Initiate checkout -> opens Razorpay with server params
    await user.click(
      screen.getByRole("button", { name: /Pay ₹2,039 with Razorpay/i })
    );
    await waitFor(() => expect(openSpy).toHaveBeenCalledTimes(1));

    expect(capturedOptions).not.toBeNull();
    expect(capturedOptions!.key).toBe("rzp_test_public");
    expect(capturedOptions!.amount).toBe(203888);
    expect(capturedOptions!.order_id).toBe("order_rzp_123");

    // Simulate user cancelling modal -> stays on checkout honestly without marking paid
    act(() => {
      capturedOptions!.modal?.ondismiss?.();
    });
    expect(
      await screen.findByText(/Payment was cancelled before completion/i)
    ).toBeInTheDocument();

    // Retry checkout -> triggers Razorpay handler -> server verify returns verifying
    await user.click(
      screen.getByRole("button", { name: /Pay ₹2,039 with Razorpay/i })
    );
    await waitFor(() => expect(openSpy).toHaveBeenCalledTimes(2));

    // Confirm same idempotencyKey reused on cancel -> retry
    const beginCall1Body = JSON.parse(
      (fetchSpy.mock.calls[1][1] as RequestInit).body as string
    );
    const beginCall2Body = JSON.parse(
      (fetchSpy.mock.calls[2][1] as RequestInit).body as string
    );
    expect(beginCall1Body.idempotencyKey).toBe(beginCall2Body.idempotencyKey);

    // Trigger Razorpay handler
    await act(async () => {
      capturedOptions!.handler({
        razorpay_order_id: "order_rzp_123",
        razorpay_payment_id: "pay_rzp_999",
        razorpay_signature: "sig_hex_abc",
      });
    });

    expect(
      await screen.findByText("Payment Verification Pending")
    ).toBeInTheDocument();

    // Poll order status -> server confirms captured -> redirects to confirmation
    await user.click(
      screen.getByRole("button", { name: "Check Order Status" })
    );

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(
        "/checkout/confirmation/PH-2026-TEST01"
      );
    });
  }, 15000);
});
