import { test, expect } from "@playwright/test";

const OWNER = { email: "owner@sehatbersama.test", password: "Password123!" };

test.describe("Authentication & route protection", () => {
  test("unauthenticated /app redirects to /login", async ({ page }) => {
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Masuk ke Klinika" })).toBeVisible();
  });

  test("wrong password shows an error and stays on login", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(OWNER.email);
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page.getByText(/Email atau password salah/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("owner logs in and sees the dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(OWNER.email);
    await page.getByLabel("Password").fill(OWNER.password);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: "Ringkasan" })).toBeVisible();
    // KPI cards render with real data.
    await expect(page.getByText("Appointment hari ini")).toBeVisible();
  });
});
