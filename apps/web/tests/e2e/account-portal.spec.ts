import { test, expect } from "@playwright/test";

const ACCOUNT_ROUTES = [
  "/account",
  "/account/orders",
  "/account/addresses",
  "/account/wishlist",
  "/account/stories",
  "/account/profile/edit",
  "/account/security",
];

test.describe("Customer Account Portal Guards & API Security", () => {
  for (const route of ACCOUNT_ROUTES) {
    test(`redirects unauthenticated user from ${route} to login`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));

      await page.goto(route);
      await expect(page).toHaveURL(/\/login\?redirectTo=/);
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("account API endpoints reject unauthenticated requests with 401", async ({
    request,
  }) => {
    const profileRes = await request.patch("/api/account/profile", {
      data: { name: "Test User" },
    });
    expect(profileRes.status()).toBe(401);

    const addrListRes = await request.get("/api/account/addresses");
    expect(addrListRes.status()).toBe(401);

    const addrCreateRes = await request.post("/api/account/addresses", {
      data: {
        recipient: "Test User",
        phone: "9876543210",
        line1: "12 MG Road",
        city: "Bengaluru",
        state: "Karnataka",
        postal_code: "560001",
      },
    });
    expect(addrCreateRes.status()).toBe(401);

    const wishlistRes = await request.get("/api/account/wishlist");
    expect(wishlistRes.status()).toBe(401);
  });

  test("product detail wishlist button renders cleanly without console errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/collections");
    const productLinks = page.locator('a[href^="/products/"]');
    const count = await productLinks.count();

    if (count > 0) {
      await productLinks.first().click();
      await expect(page).toHaveURL(/\/products\//);

      const wishlistBtn = page.getByRole("button", {
        name: /Save to Wishlist|Saved in Wishlist/i,
      });
      await expect(wishlistBtn).toBeVisible();

      // Verify zero horizontal overflow
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);

      // Clicking while logged out redirects cleanly to login
      await wishlistBtn.click();
      await expect(page).toHaveURL(/\/login\?redirectTo=/);
    }

    expect(consoleErrors).toEqual([]);
  });
});
