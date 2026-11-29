import { test, expect } from "@playwright/test";

/**
 * E2E: Homepage smoke test
 */
test.describe("Homepage", () => {
  test("loads and shows brand name", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("PRIME");
    await expect(page.locator("h1")).toContainText("HOOD");
  });

  test("shop now link goes to collections", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Shop Now" }).click();
    await expect(page).toHaveURL(/\/collections/);
  });

  test("scan your story link goes to scan", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Scan Your Story" }).click();
    await expect(page).toHaveURL(/\/scan/);
  });
});

/**
 * E2E: Auth flows
 */
test.describe("Authentication", () => {
  test("login page renders correctly", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
  });

  test("register page renders correctly", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  });

  test("login form validates empty submission", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign in" }).click();
    // Form should not submit with empty fields
    await expect(page).toHaveURL(/\/login/);
  });

  test("admin routes redirect to login when unauthenticated", async ({ page }) => {
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("account routes redirect to login when unauthenticated", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login/);
  });
});

/**
 * E2E: Security checks
 */
test.describe("Security headers", () => {
  test("X-Frame-Options is DENY", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.headers()["x-frame-options"]).toBe("DENY");
  });

  test("X-Content-Type-Options is nosniff", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  });
});
