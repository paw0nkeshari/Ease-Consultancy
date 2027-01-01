import assert from "node:assert/strict";
import { chromium } from "playwright";

const siteUrl = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const switchSelector = "[data-ease-language-switch]";

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const openPage = async (path) => {
    await page.goto(siteUrl + "/" + path, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(switchSelector, { timeout: 15000 });
    return page.locator(switchSelector);
  };

  // Default English, switch to Hindi, then restore the exact original English copy.
  let languageButton = await openPage("index.html");
  assert.equal((await languageButton.textContent()).trim(), "हिंदी");
  const originalTopbar = await page.locator(".topbar span:first-child").textContent().catch(() => null);
  await languageButton.click();
  await page.waitForFunction(() => document.documentElement.dataset.easeContentLanguage === "hi");
  assert.equal((await languageButton.textContent()).trim(), "English");
  assert.equal(await languageButton.getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.evaluate(() => localStorage.getItem("ease-site-language")), "hi");
  assert.equal(await page.locator("#easeNavSearchInput").getAttribute("placeholder"), "सेवाएँ और पेज खोजें…");

  await languageButton.click();
  await page.waitForFunction(() => document.documentElement.dataset.easeContentLanguage === "en");
  assert.equal((await languageButton.textContent()).trim(), "हिंदी");
  assert.equal(await languageButton.getAttribute("aria-pressed"), "false");
  assert.equal(await page.evaluate(() => localStorage.getItem("ease-site-language")), "en");
  if (originalTopbar !== null) {
    assert.equal(await page.locator(".topbar span:first-child").textContent(), originalTopbar);
  }

  // The About intro is the only section receiving this paragraph translation.
  languageButton = await openPage("about.html");
  const aboutIntro = page.locator("#who-we-are .section-head p");
  const savedEnglishIntro = await aboutIntro.getAttribute("data-ease-original-text");
  assert.ok(savedEnglishIntro, "About intro must retain its original English text");
  await languageButton.click();
  await page.waitForFunction(() => {
    const intro = document.querySelector("#who-we-are .section-head p");
    return intro?.getAttribute("lang") === "hi";
  });
  const translatedIntro = (await aboutIntro.textContent()).trim();
  assert.notEqual(translatedIntro, savedEnglishIntro.trim());
  assert.ok((await page.locator(".hero-card > p:not(.stats-note)").textContent()).includes("व्यावहारिक सहायता"), "About hero card should use the aligned Hindi description");
  assert.ok(!(await page.locator(".hero-card > p:not(.stats-note)").textContent()).includes("स्थापना"), "About hero card must not reintroduce the old unverified foundation claim");
  assert.ok((await page.locator(".story h3").textContent()).includes("व्यावसायिक"), "About story heading should translate");
  assert.ok((await page.evaluate(() => getComputedStyle(document.body).fontFamily)).includes("Noto Sans Devanagari"), "Hindi content should use the Devanagari font fallback stack");
  await languageButton.click();
  await page.waitForFunction(() => document.documentElement.dataset.easeContentLanguage === "en");
  assert.equal((await aboutIntro.textContent()).trim(), savedEnglishIntro.trim());

  // Filtered update counts and official-update link names must remain Hindi.
  languageButton = await openPage("updates.html");
  await languageButton.click();
  await page.waitForFunction(() => document.documentElement.dataset.easeContentLanguage === "hi");
  await page.locator('.update-filter[data-filter="RBI"]').click();
  await page.waitForFunction(() => {
    const status = document.getElementById("updates-status");
    return status?.getAttribute("lang") === "hi" && status.textContent.includes("अपडेट");
  });
  const readLink = page.locator(".update-read").first();
  assert.equal(await readLink.getAttribute("aria-label"), "आधिकारिक अपडेट देखें");

  console.log("PASS language switch: persistence, English restoration, scoped About translation, Hindi update counts and accessible link labels.");
} finally {
  await browser.close();
}
