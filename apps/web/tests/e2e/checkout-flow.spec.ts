import { test, expect } from "@playwright/test";

test.describe("Checkout & Order Confirmation Access Controls", () => {
  test("checkout page renders safely without console errors or horizontal overflow", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/checkout");
    await expect(page.getByText(/Your bag is/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Browse Collections" })
    ).toHaveAttribute("href", "/collections");

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test("order confirmation page blocks unauthenticated lookup and redirects to login", async ({
    page,
  }) => {
    await page.goto("/checkout/confirmation/PH-2026-NONEXISTENT");
    await expect(page).toHaveURL(
      /\/login\?redirectTo=%2Fcheckout%2Fconfirmation%2FPH-2026-NONEXISTENT/
    );
  });

  test("checkout and cart-clear endpoints reject unauthenticated requests with 401", async ({
    request,
  }) => {
    const previewRes = await request.post("/api/checkout/preview", { data: {} });
    expect(previewRes.status()).toBe(401);

    const statusRes = await request.get(
      "/api/checkout/status?orderNumber=PH-2026-TEST01"
    );
    expect(statusRes.status()).toBe(401);

    const beginRes = await request.post("/api/checkout/begin", {
      data: {
        cartId: "550e8400-e29b-41d4-a716-446655440999",
        addressId: "550e8400-e29b-41d4-a716-446655440200",
        idempotencyKey: "chk-unauth-test-key-1234",
      },
    });
    expect(beginRes.status()).toBe(401);

    const verifyRes = await request.post("/api/checkout/verify", {
      data: {
        razorpayOrderId: "order_1",
        razorpayPaymentId: "pay_1",
        razorpaySignature: "sig_1",
        orderId: "550e8400-e29b-41d4-a716-446655440001",
      },
    });
    expect(verifyRes.status()).toBe(401);

    const clearRes = await request.post("/api/cart/clear");
    expect(clearRes.status()).toBe(401);
  });
});
