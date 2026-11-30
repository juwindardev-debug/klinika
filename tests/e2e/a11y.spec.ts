import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const OWNER = { email: "owner@sehatbersama.test", password: "Password123!" };

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

async function scan(page: import("@playwright/test").Page) {
  return new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
}

test.describe("Accessibility (axe, WCAG 2.1 AA)", () => {
  test("login page has no serious/critical violations", async ({ page }) => {
    await page.goto("/login");
    const res = await scan(page);
    const serious = res.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2)).toEqual([]);
  });

  test("public booking page has no serious/critical violations", async ({ page }) => {
    await page.goto("/book/dentalcare-plus");
    const res = await scan(page);
    const serious = res.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2)).toEqual([]);
  });

  test("dashboard has no serious/critical violations", async ({ page }) => {
    await login(page);
    const res = await scan(page);
    const serious = res.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2)).toEqual([]);
  });

  test("appointments page has no serious/critical violations", async ({ page }) => {
    await login(page);
    await page.goto("/app/appointments");
    const res = await scan(page);
    const serious = res.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2)).toEqual([]);
  });
});
