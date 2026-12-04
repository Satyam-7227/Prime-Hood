import { test, expect } from "@playwright/test";

const STOREFRONT_ROUTES = [
  "/",
  "/collections",
  "/cart",
  "/search",
  "/scan",
  "/contact",
  "/policies/privacy",
  "/policies/terms",
  "/policies/shipping",
  "/policies/returns",
  "/policies/cancellation",
  "/policies/size-guide",
] as const;

test.describe("Storefront Layout, Navigation & Accessibility", () => {
  test("desktop header, announcement bar, and footer render without unverified shipping claims", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    const announcementBar = page.getByTestId("announcement-bar");
    await expect(announcementBar).toBeVisible();
    await expect(announcementBar).not.toContainText(/499|free shipping/i);

    const nav = page.getByRole("navigation", { name: "Primary navigation" });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Drops" })).toHaveAttribute("href", "/collections");
    await expect(nav.getByRole("link", { name: "Collections" })).toHaveAttribute(
      "href",
      "/collections"
    );
    await expect(nav.getByRole("link", { name: "Scan Your Story" })).toHaveAttribute(
      "href",
      "/scan"
    );

    // Wordmark & right utility icons
    await expect(
      page.getByRole("banner").getByRole("link", { name: "PRIME.HOOD Home" })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Search", exact: true })).toHaveAttribute(
      "href",
      "/search"
    );
    await expect(page.getByRole("link", { name: "Wishlist", exact: true })).toHaveAttribute(
      "href",
      "/account/wishlist"
    );
    await expect(page.getByRole("link", { name: "Account", exact: true })).toHaveAttribute(
      "href",
      "/account"
    );
    await expect(
      page.getByRole("button", { name: "Shopping Bag", exact: true })
    ).toHaveAttribute("aria-haspopup", "dialog");

    // Footer links
    const footer = page.getByRole("contentinfo");
    await expect(footer).toBeVisible();
    await expect(footer.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/policies/privacy"
    );
    await expect(footer.getByRole("link", { name: "Terms of Service" })).toHaveAttribute(
      "href",
      "/policies/terms"
    );
    await expect(footer.getByRole("link", { name: "Shipping Policy" })).toHaveAttribute(
      "href",
      "/policies/shipping"
    );
    await expect(footer.getByRole("link", { name: "Returns & Refunds" })).toHaveAttribute(
      "href",
      "/policies/returns"
    );
    // No fake newsletter textbox
    await expect(footer.getByRole("textbox")).toHaveCount(0);
  });

  test("mobile navigation drawer opens, traps focus, closes on Escape, and restores focus", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const trigger = page.getByRole("button", { name: "Open navigation menu" });
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    await trigger.click();

    const drawer = page.getByRole("dialog", { name: "Mobile navigation" });
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute("aria-modal", "true");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");

    const closeBtn = page.getByRole("button", { name: "Close navigation menu" });
    await expect(closeBtn).toBeFocused();

    // Verify Tab stays inside drawer
    await page.keyboard.press("Shift+Tab");
    const activeInsideDrawer = await drawer.evaluate((el) =>
      el.contains(document.activeElement)
    );
    expect(activeInsideDrawer).toBe(true);

    // Escape closes drawer and restores focus to trigger
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(drawer).not.toBeVisible();
    await expect(trigger).toBeFocused();

    // Re-open and navigate via link
    await trigger.click();
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: "Collections" }).click();
    await expect(page).toHaveURL(/\/collections/);
  });

  test("all storefront routes render with zero console/page errors, valid images, and no horizontal overflow across desktop, tablet, and mobile", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    const viewports = [
      { name: "desktop", width: 1280, height: 800 },
      { name: "tablet", width: 768, height: 1024 },
      { name: "mobile", width: 375, height: 812 },
    ] as const;

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of STOREFRONT_ROUTES) {
        const res = await page.goto(route, { waitUntil: "domcontentloaded" });
        expect(res?.status(), `${route} HTTP status at ${vp.name}`).toBe(200);

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow, `Horizontal overflow on ${route} at ${vp.name}`).toBe(false);

        const brokenImages = await page.evaluate(() =>
          Array.from(document.querySelectorAll("img"))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.src)
        );
        expect(brokenImages, `Broken images on ${route} at ${vp.name}`).toEqual([]);
      }
    }

    expect(pageErrors, "Uncaught page errors").toEqual([]);
    expect(consoleErrors, "Console errors").toEqual([]);
  });
});

test.describe("Homepage Content, Scan Messaging & Route Regressions", () => {
  test("homepage communicates SCAN YOUR STORY coming-soon status and clean empty states", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    // SCAN YOUR STORY concept + coming-soon notice
    await expect(page.getByText("Coming Soon · Artwork Scan")).toBeVisible();
    await expect(page.getByText(/never a QR code/i)).toBeVisible();
    await expect(
      page.getByText(/currently in development and not active yet/i)
    ).toBeVisible();

    await page.getByRole("link", { name: "Preview Scan Experience" }).click();
    await expect(page).toHaveURL(/\/scan/);
    await expect(page.getByText(/Live camera artwork scanning is not active yet/i)).toBeVisible();
  });

  test("search and cart pages work without regressions", async ({ page }) => {
    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: "Your Bag" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Continue shopping|Browse Collections/i }).first()
    ).toBeVisible();

    await page.goto("/search");
    const searchInput = page.getByRole("searchbox");
    await searchInput.fill("hoodie");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/\/search\?q=hoodie/);
    await expect(page.getByText(/Search results for/i)).toBeVisible();
  });

  test("auth pages do not render storefront navigation or footer", async ({ page }) => {
    for (const authRoute of ["/login", "/register", "/reset-password"]) {
      await page.goto(authRoute);
      await expect(page.getByTestId("announcement-bar")).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Primary navigation" })).toHaveCount(0);
      await expect(page.getByRole("contentinfo")).toHaveCount(0);
    }
  });
});
