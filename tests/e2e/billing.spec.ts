import { test, expect } from "@playwright/test";

const OWNER = { email: "owner@sehatbersama.test", password: "Password123!" };

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

test.describe("Billing page (read-only)", () => {
  test("owner sees current plan, usage and plans", async ({ page }) => {
    await login(page);
    await page.goto("/app/billing");
    await expect(page.getByText("Paket saat ini")).toBeVisible();
    await expect(page.getByText("Staf aktif")).toBeVisible();
    await expect(page.getByText("Appointment bulan ini")).toBeVisible();
    // Plan cards render.
    await expect(page.getByText("Clinic", { exact: true })).toBeVisible();
    await expect(page.getByText("Riwayat invoice", { exact: false })).toBeVisible();
  });
});
