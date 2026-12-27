import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({ headless: true });
const failures = [];
const passed = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const runtimeErrors = [];
  const localTestHost = ["127.0.0.1", "localhost"].includes(new URL(base).hostname);
  page.on("pageerror", error => {
    const message = error.message || String(error);
    // Cloudflare rejects the production Turnstile key on the local CI host (110200).
    // Ignore only that expected host-registration error; all other runtime errors still fail.
    if (localTestHost && message.includes("[Cloudflare Turnstile] Error: 110200.")) return;
    runtimeErrors.push(message);
  });
  await page.goto(base + "/finance.html", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#tool-body");

  // Exercise the shared Uiverse globe loader directly against its shipped assets.
  await page.addStyleTag({ path: "ease-site-loader.css" });
  await page.addScriptTag({ path: "ease-site-loader.js" });
  const siteLoader = page.locator("#ease-site-loader");
  await siteLoader.waitFor({ state: "visible", timeout: 3000 });
  assert.equal(await siteLoader.getAttribute("role"), "status",
    "globe loader must expose a status role to assistive technology");
  await page.waitForFunction(() => !document.querySelector("#ease-site-loader"), null, { timeout: 5000 });
  passed.push("Uiverse globe loader appears and dismisses after page load");

  // The workflow hero card must remain visible at the exact laptop, tablet and
  // mobile widths requested, with no horizontal viewport overflow.
  const workflowCard = page.locator(".hero-card");
  for (const width of [1440, 976, 768, 390]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    assert.equal(await workflowCard.isVisible(), true,
      "workflow summary panel must remain visible at " + width + "px");
    const cardBox = await workflowCard.boundingBox();
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    assert.ok(cardBox && cardBox.x >= 0 && cardBox.x + cardBox.width <= viewportWidth + 1,
      "workflow summary panel must fit inside " + width + "px viewport");
    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(documentWidth <= viewportWidth + 1,
      "calculator page must not overflow horizontally at " + width + "px");
  }
  passed.push("workflow summary panel visible at laptop, tablet and phone widths");
  await page.setViewportSize({ width: 1440, height: 900 });

  // All 26 calculators remain discoverable in the four compact category menus;
  // the separate card directory is intentionally no longer rendered.
  assert.equal(await page.locator("#calculator-directory").count(), 0,
    "the standalone 26-card calculator directory must remain removed");
  const categoryGroups = page.locator(".calculator-category-nav .nav-dropdown");
  assert.equal(await categoryGroups.count(), 4, "all four calculator category menus must remain visible");
  const categoryTools = page.locator(".calculator-category-nav [data-calc-link]");
  assert.equal(await categoryTools.count(), 26, "the four category menus must expose all 26 calculator tools");
  const categoryIds = await categoryTools.evaluateAll(links => links.map(link => link.getAttribute("data-calc-link")));
  assert.equal(new Set(categoryIds).size, 26, "calculator category links must be unique");
  const groupCounts = await categoryGroups.evaluateAll(groups =>
    groups.map(group => group.querySelectorAll(".dropdown-menu [data-calc-link]").length)
  );
  assert.deepEqual(groupCounts, [6, 10, 5, 5], "category menus must retain their six, ten, five and five tools");
  await categoryGroups.first().locator(":scope > button").click();
  await page.locator('.calculator-category-nav [data-calc-link="foir"]').click();
  await page.waitForFunction(() => document.querySelector("#tool-title")?.textContent === "FOIR Calculator");
  passed.push("26 unique calculator tools available in four category menus without the card directory");

  const choose = async key => {
    await page.evaluate(key => {
      if (typeof window.selectCalc !== "function") throw new Error("Calculator selector is unavailable.");
      window.selectCalc(key);
    }, key);
    await page.waitForSelector("#tool-body .actions button:not(.secondary)");
  };
  const fill = async values => {
    for (const [id, value] of Object.entries(values)) {
      await page.locator("#" + id).fill(String(value));
    }
  };
  const calculate = async () => {
    await page.locator("#tool-body .actions button:not(.secondary)").first().click();
    await page.waitForSelector("#inline-result");
    return await page.locator("#inline-result").innerText();
  };
  const assertContains = (actual, expected, label) => {
    assert.ok(actual.includes(expected), label + ": expected output to include " + expected + "; got " + actual);
    passed.push(label);
  };

  // Monthly reducing-balance EMI: ₹10,00,000 at 18% p.a. for 36 months.
  await choose("emi");
  await fill({ amount: 1000000, rate: 18, tenureMonths: 36, firstDate: "2027-01-31" });
  let output = await calculate();
  assertContains(output, "Monthly", "EMI default frequency matches the selected monthly option");
  assertContains(output, "₹36,152", "monthly reducing-balance EMI known example");
  assertContains(output, "36", "EMI schedule period count");
  assertContains(output, "₹3,01,486", "EMI total interest rounding");
  const scheduleDates = await page.locator("#schedule-table tbody tr td:nth-child(2)").allTextContents();
  assert.deepEqual(scheduleDates.slice(0, 4), ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"],
    "monthly schedule must clamp month-end dates without skipping months or changing the calendar day");
  passed.push("monthly month-end schedule dates");
  const finalClosing = await page.locator("#schedule-table tbody tr:last-child td:nth-child(7)").textContent();
  assert.equal((finalClosing || "").trim(), "₹0", "final monthly repayment should clear the balance");
  passed.push("final repayment clears principal");

  // Zero-interest edge case must divide principal evenly across periods.
  await fill({ amount: 1200000, rate: 0, tenureMonths: 12, firstDate: "2027-02-28" });
  output = await calculate();
  assertContains(output, "₹1,00,000", "zero-interest monthly EMI");

  // Negative principal and negative rate must fail closed, not produce negative payment values.
  await fill({ amount: -100000, rate: 18, tenureMonths: 36, firstDate: "2027-01-31" });
  output = await calculate();
  assertContains(output, "Invalid input", "negative loan principal rejected");
  await fill({ amount: 100000, rate: -2, tenureMonths: 36, firstDate: "2027-01-31" });
  output = await calculate();
  assertContains(output, "Invalid input", "negative interest rate rejected");

  // FOIR: (₹12,000 + ₹5,000 + ₹25,000) / ₹80,000 = 52.50%.
  await choose("foir");
  await fill({ income: 80000, existing: 12000, other: 5000, proposed: 25000, maxFoir: 55 });
  output = await calculate();
  assertContains(output, "52.50%", "FOIR known example");
  assertContains(output, "Within limit", "FOIR status");
  assertContains(output, "₹27,000", "FOIR available EMI capacity");
  await fill({ income: 0, existing: 12000, other: 5000, proposed: 25000, maxFoir: 55 });
  output = await calculate();
  assertContains(output, "Invalid input", "zero income rejected for FOIR");

  // LTV: ₹18 lakh against ₹30 lakh = 60%; zero property value must be rejected.
  await choose("ltv");
  await fill({ property: 3000000, existing: 0, loan: 1800000, maxLtv: 60 });
  output = await calculate();
  assertContains(output, "60.00%", "LTV known example");
  assertContains(output, "Within LTV", "LTV status");
  await fill({ property: 0, existing: 0, loan: 1800000, maxLtv: 60 });
  output = await calculate();
  assertContains(output, "Invalid input", "zero property value rejected for LTV");

  // Overdue interest uses instalment due date to payment/calculation date, not sanction-to-first-EMI.
  await choose("overdue");
  await fill({ due: 25000, rate: 24, dueDate: "2026-01-01", calcDate: "2026-01-31", charge: 500, basis: 365 });
  output = await calculate();
  assertContains(output, "30", "overdue days from instalment due date");
  assertContains(output, "₹493", "overdue simple penal interest at 24% for 30 days");
  assertContains(output, "₹25,993", "overdue total including other charges");
  await fill({ due: 25000, rate: 24, dueDate: "2026-02-01", calcDate: "2026-01-31", charge: 500, basis: 365 });
  output = await calculate();
  assertContains(output, "Invalid input", "payment/calculation date before instalment due date rejected");
  
  // A pre-EMI date before sanction is never accepted.
  await choose("preemi");
  const twoDaysAgo = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() - 2);
    return d.toISOString().slice(0, 10);
  });
  const yesterday = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
  });
  await fill({ amount: 1000000, rate: 12, sanction: yesterday, firstEmi: twoDaysAgo, tenureMonths: 36 });
  await page.locator("#preemi-calculate-btn").click();
  const preStatus = await page.locator("#preemi-status").textContent();
  assert.ok(/invalid/i.test(preStatus || ""), "First EMI date must be after sanction date");
  passed.push("pre-EMI invalid date rejected");

  assert.deepEqual(runtimeErrors, [], "calculator page should not emit JavaScript runtime errors");
  console.log("Calculator browser QA passed:", passed.length, "checks");
  for (const item of passed) console.log("PASS", item);
} finally {
  await browser.close();
}
