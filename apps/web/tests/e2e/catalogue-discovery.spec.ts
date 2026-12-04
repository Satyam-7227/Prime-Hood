import { test, expect } from "@playwright/test";

test.describe("Catalogue Discovery, Search & PDP Flows", () => {
  test("collections page renders curated series and all-pieces view cleanly across viewports", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const viewports = [
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 375, height: 812 },
    ] as const;

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const res = await page.goto("/collections", { waitUntil: "domcontentloaded" });
      expect(res?.status()).toBe(200);

      await expect(
        page.getByRole("heading", { level: 1, name: /Collections/i })
      ).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);

      const brokenImages = await page.evaluate(() =>
        Array.from(document.querySelectorAll("img"))
          .filter((img) => !img.complete || img.naturalWidth === 0)
          .map((img) => img.src)
      );
      expect(brokenImages).toEqual([]);
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("search page handles live query submission, clear button, and empty states", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/search");

    await expect(
      page.getByRole("heading", { level: 1, name: /Search Catalogue/i })
    ).toBeVisible();
    await expect(page.getByText(/Enter a keyword or SKU above/i)).toBeVisible();

    const searchInput = page.getByRole("searchbox", { name: "Search products" });
    await searchInput.fill("hoodie");
    await page.getByRole("button", { name: "Search", exact: true }).click();

    await expect(page).toHaveURL(/\/search\?q=hoodie/);
    await expect(page.getByText(/Search results for/i)).toBeVisible();

    await page.getByRole("button", { name: "Clear search query" }).click();
    await expect(page).toHaveURL(/\/search$/);
  });

  test("unknown collection and product slugs return 404 cleanly", async ({
    page,
  }) => {
    const colRes = await page.goto("/collections/non-existent-collection-slug-999");
    expect(colRes?.status()).toBe(404);

    const prodRes = await page.goto("/products/non-existent-product-slug-999");
    expect(prodRes?.status()).toBe(404);
  });
});
