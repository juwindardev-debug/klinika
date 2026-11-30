/**
 * Capture portfolio screenshots from the LIVE site into docs/screenshots/.
 * Usage: node scripts/capture-screenshots.mjs [baseUrl]
 * Requires Playwright chromium installed.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] || "https://klinika-ibrl.netlify.app";
const OUT = "docs/screenshots";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

async function shot(name, { fullPage = false } = {}) {
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  console.log("saved", name);
}

// 1. Landing
await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
await shot("01-landing");

// 2. Public booking
await page.goto(`${BASE}/book/dentalcare-plus`, { waitUntil: "networkidle" });
await shot("02-public-booking");

// 3. Login
await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
await shot("03-login");

// Login
await page.fill('input[name="email"]', "owner@sehatbersama.test");
await page.fill('input[name="password"]', "Password123!");
await page.click('button[type="submit"]');
await page.waitForURL(/\/app$/, { timeout: 15000 });

// 4. Dashboard
await page.waitForTimeout(1500);
await shot("04-dashboard", { fullPage: true });

// 5. Appointments
await page.goto(`${BASE}/app/appointments`, { waitUntil: "networkidle" });
await shot("05-appointments", { fullPage: true });

// 6. Patients
await page.goto(`${BASE}/app/patients`, { waitUntil: "networkidle" });
await shot("06-patients");

// 7. Services
await page.goto(`${BASE}/app/services`, { waitUntil: "networkidle" });
await shot("07-services");

// 8. Billing
await page.goto(`${BASE}/app/billing`, { waitUntil: "networkidle" });
await shot("08-billing", { fullPage: true });

// 9. Developer
await page.goto(`${BASE}/app/developer`, { waitUntil: "networkidle" });
await shot("09-developer", { fullPage: true });

// 10. Audit
await page.goto(`${BASE}/app/audit`, { waitUntil: "networkidle" });
await shot("10-audit");

await browser.close();
console.log("done");
