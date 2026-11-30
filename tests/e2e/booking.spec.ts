import { test, expect } from "@playwright/test";

/** Next Monday at least 10 days out → a working day with (seeded) free slots. */
function futureMonday(): string {
  const d = new Date();
  d.setDate(d.getDate() + 10);
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

test.describe("Public booking flow", () => {
  test("a patient can book an appointment online end-to-end", async ({ page }) => {
    await page.goto("/book/dentalcare-plus");
    await expect(page.getByRole("heading", { name: "Buat janji temu" })).toBeVisible();

    // Step 1: choose the first service.
    await page.locator("button", { hasText: "menit" }).first().click();

    // Step 2: pick a future working date, wait for slots, choose the first one.
    const dateInput = page.locator('input[type="date"]');
    await dateInput.fill(futureMonday());
    // Pick the first AVAILABLE (enabled) slot.
    const slotButton = page.locator("button.tabular-nums:not([disabled])").first();
    await expect(slotButton).toBeVisible({ timeout: 10_000 });
    const chosenTime = (await slotButton.textContent())?.trim() ?? "";
    await slotButton.click();
    await page.getByRole("button", { name: "Lanjut" }).click();

    // Step 3: fill details and confirm.
    await page.getByLabel("Nama lengkap *").fill("Pasien E2E");
    await page.getByLabel("Nomor HP *").fill("081200998877");
    await page.getByRole("button", { name: "Konfirmasi booking" }).click();

    // Success page.
    await expect(page).toHaveURL(/\/book\/dentalcare-plus\/success/);
    await expect(page.getByRole("heading", { name: "Booking berhasil!" })).toBeVisible();
    expect(chosenTime.length).toBeGreaterThan(0);
  });
});
