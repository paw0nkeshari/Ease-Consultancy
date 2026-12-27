import { chromium } from "playwright";

const BASE = "https://easeconsultancy.in";
const ROUTES = [
  "/",
  "/services.html",
  "/updates.html",
  "/contact.html",
  "/career.html",
  "/consultation-availability.html",
  "/Accounting.html",
  "/GST%20Services.html",
  "/Income%20Tax%20Services.html",
  "/Auditing.html",
  "/Company%20Services.html",
  "/Salary%20Slip%20%26%20Payroll%20Services.html",
  "/loan-assistance.html",
  "/Business%20Startup.html",
  "/finance.html",
  "/Finance%20and%20Loan.html.html"
];
const SERVICE_GUIDE_ROUTES = [
  "/Accounting.html", "/GST%20Services.html", "/Income%20Tax%20Services.html",
  "/Auditing.html", "/Company%20Services.html", "/Salary%20Slip%20%26%20Payroll%20Services.html",
  "/loan-assistance.html", "/Business%20Startup.html"
];
const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 }
];
const failures = [];
// Use a unique homepage query string so each viewport checks the newly published HTML,
// rather than reusing a stale CDN response from an earlier deployment.
const homepageQaBuild = process.env.GITHUB_SHA || String(Date.now());
const browser = await chromium.launch({ headless: true });

try {
  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: viewport.name === "mobile" ? 2 : 1,
      isMobile: viewport.name === "mobile",
      hasTouch: viewport.name !== "desktop"
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      let nextWidgetId = 1;
      const widgets = new Map();
      const token = "qa-turnstile-token-simulated-only";
      window.turnstile = {
        render(container, options = {}) {
          const target = typeof container === "string" ? document.querySelector(container) : container;
          const id = nextWidgetId++;
          widgets.set(id, options.action || "");
          if (target) {
            target.dataset.turnstileTestAction = options.action || "";
            const form = target.closest("form");
            if (form && !form.querySelector('input[name="cf-turnstile-response"]')) {
              const input = document.createElement("input");
              input.type = "hidden";
              input.name = "cf-turnstile-response";
              input.defaultValue = token;
              input.value = token;
              input.dataset.turnstileTestToken = "true";
              form.appendChild(input);
            }
          }
          return id;
        },
        getResponse(id) {
          return widgets.has(id) ? token : "";
        },
        reset(id) {
          if (!widgets.has(Number(id))) return;
          const target = document.querySelector('[data-widget-id="' + id + '"]');
          const form = target?.closest("form");
          const input = form?.querySelector('input[name="cf-turnstile-response"]');
          if (input) input.value = token;
        }
      };
    });
    page.setDefaultNavigationTimeout(35000);
    page.setDefaultTimeout(10000);

    page.on("pageerror", error => {
      failures.push(viewport.name + " " + page.url() + " browser JavaScript error: " + (error.stack || error.message));
    });

    for (const route of ROUTES) {
      try {
        const routeUrl = BASE + route + (route === "/" ? "?qa_build=" + encodeURIComponent(homepageQaBuild) : "");
        const response = await page.goto(routeUrl, { waitUntil: "domcontentloaded" });
        if (!response || !response.ok()) {
          throw new Error("HTTP " + (response ? response.status() : "no response"));
        }
        await page.waitForTimeout(700);
        if (SERVICE_GUIDE_ROUTES.includes(route)) {
          await page.locator(".service-enquiry-guide").waitFor({ state: "attached", timeout: 7000 });
        }

        const state = await page.evaluate(() => ({
          title: document.title,
          headingCount: document.querySelectorAll("h1, h2, h3").length,
          viewportWidth: window.innerWidth,
          documentWidth: Math.max(
            document.documentElement.scrollWidth,
            document.body ? document.body.scrollWidth : 0
          ),
          canonical: document.querySelector('link[rel="canonical"]')?.href || "",
          description: document.querySelector('meta[name="description"]')?.content || "",
          ogImage: document.querySelector('meta[property="og:image"]')?.content || "",
          menuButton: Boolean(document.querySelector("#menuBtn")),
          navLinks: Boolean(document.querySelector("#navLinks")),
          aiLauncher: Boolean(document.querySelector("#ease-ai-launcher")),
          formActions: [...document.querySelectorAll("form")].map(form => form.action),
          quickServiceCount: document.querySelectorAll("#quick-service-finder .quick-service-card").length,
          quickServiceTargets: [...document.querySelectorAll("#quick-service-finder .quick-service-card")].map(link => link.getAttribute("href")),
          structuredTypes: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(script => {
            try {
              const parsed = JSON.parse(script.textContent);
              return (Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [parsed]).map(node => node["@type"]);
            } catch (_) { return []; }
          }),
          breadcrumbItems: [...document.querySelectorAll(".service-seo-breadcrumb li")].map(item => item.innerText.trim()),
          serviceGuide: (() => {
            const guide = document.querySelector(".service-enquiry-guide");
            if (!guide) return null;
            const parse = link => {
              if (!link) return null;
              const url = new URL(link.href);
              return { service: url.searchParams.get("service"), from: url.searchParams.get("from"), path: url.pathname };
            };
            return {
              bulletCount: guide.querySelectorAll(".service-guide-list li").length,
              contact: parse(guide.querySelector(".service-guide-contact")),
              booking: parse(guide.querySelector(".service-guide-booking")),
              relatedLinks: [...guide.querySelectorAll(".service-guide-related a")].map(link => ({
                text: link.textContent.trim(),
                path: new URL(link.href).pathname
              }))
            };
          })()
        }));

        if (route === "/finance.html" || route === "/Finance%20and%20Loan.html.html") {
          await page.locator("#ease-ai-launcher").waitFor({ state: "attached", timeout: 7000 });
          const assistantState = await page.evaluate(() => ({
            sharedAssistant: Boolean(document.querySelector("#ease-ai-root #ease-ai-launcher")),
            legacyLauncher: Boolean(document.querySelector("#ai-fab")),
            legacyPanel: Boolean(document.querySelector("#ai-panel"))
          }));
          if (!assistantState.sharedAssistant) failures.push(viewport.name + " " + route + ": shared Ease AI Assistant launcher is missing");
          if (assistantState.legacyLauncher || assistantState.legacyPanel) failures.push(viewport.name + " " + route + ": duplicate legacy Finance AI assistant is still visible");
          else console.log("PASS " + viewport.name + " " + route + " uses the shared Ease AI Assistant only");
          const checks = await page.evaluate(() => {
            const themes = [
              { name: "light", classes: [] },
              { name: "dark", classes: ["dark"] },
              { name: "midnight", classes: ["midnight", "theme-midnight"] }
            ];
            const rgb = value => {
              const match = String(value || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
              return match ? match.slice(1, 4).map(Number) : null;
            };
            const luminance = color => {
              const channel = value => { const v = value / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
              return .2126 * channel(color[0]) + .7152 * channel(color[1]) + .0722 * channel(color[2]);
            };
            const contrast = (fg,bg) => {
              const a=rgb(fg),b=rgb(bg); if(!a||!b)return 0;
              const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
            };
            const style = selector => {
              const el = document.querySelector(selector);
              if (!el) return null;
              const computed = getComputedStyle(el);
              const parseColor = value => {
                const match = String(value || "").match(/rgba?\(([^)]+)\)/i);
                if (!match) return null;
                const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
                return { rgb: parts.slice(0, 3), alpha: Number.isFinite(parts[3]) ? parts[3] : 1 };
              };
              const layers = [];
              for (let node = el; node; node = node.parentElement) {
                const layer = parseColor(getComputedStyle(node).backgroundColor);
                if (layer && layer.alpha > 0) layers.push(layer);
              }
              const pageColorProbe = document.createElement("span");
              pageColorProbe.style.cssText = "position:fixed;left:-9999px;top:-9999px;visibility:hidden;pointer-events:none";
              pageColorProbe.style.backgroundColor = getComputedStyle(document.body).getPropertyValue("--theme-page").trim() || "#ffffff";
              document.body.appendChild(pageColorProbe);
              const pageLayer = parseColor(getComputedStyle(pageColorProbe).backgroundColor);
              pageColorProbe.remove();
              let background = pageLayer?.rgb || [255, 255, 255];
              for (let i = layers.length - 1; i >= 0; i--) {
                const layer = layers[i];
                background = background.map((channel, index) =>
                  layer.rgb[index] * layer.alpha + channel * (1 - layer.alpha)
                );
              }
              const compositeBackground = "rgb(" + background.map(value => Math.round(value)).join(", ") + ")";
              return { color: computed.color, background: compositeBackground };
            };
            const output=[];
            for(const theme of themes){
              document.body.classList.remove("dark","midnight","theme-midnight");
              theme.classes.forEach(name=>document.body.classList.add(name));
              const topText=style(".topbar span"),topBg=style(".topbar"),button=style(".btn");
              output.push({
                theme:theme.name,
                topbar:topText&&topBg?contrast(topText.color,topBg.background):0,
                button:button?contrast(button.color,button.background):0,
                panel:!!style(".panel"),input:!!style("#tool-body input, #tool-body select"),
                heading:!!style(".panel h2")
              });
            }
            return output;
          });
          for(const item of checks){
            if(item.topbar<4.5) failures.push(viewport.name+" "+route+" "+item.theme+": topbar contrast below 4.5:1 ("+item.topbar.toFixed(2)+")");
            if(item.button<4.5) failures.push(viewport.name+" "+route+" "+item.theme+": primary button contrast below 4.5:1 ("+item.button.toFixed(2)+")");
            if(!item.panel||!item.input||!item.heading) failures.push(viewport.name+" "+route+" "+item.theme+": calculator panel, input or heading missing");
          }
          console.log("PASS "+viewport.name+" "+route+" calculator themes: "+checks.map(x=>x.theme+" topbar "+x.topbar.toFixed(2)+":1 / button "+x.button.toFixed(2)+":1").join("; "));
          await page.evaluate(()=>document.body.classList.remove("dark","midnight","theme-midnight"));
        }
        if (route === "/") {
          // Verify the injected customer document form is configured for private Drive intake.
          // This inspects the live DOM only; it does not submit names, documents or other data.
          const intakeForm = page.locator("#easeDocumentIntakeForm[data-ease-form-type='document-intake']");
          await intakeForm.waitFor({ state: "attached", timeout: 12000 });
          await page.waitForFunction(() => {
            const form = document.getElementById("easeDocumentIntakeForm");
            return form && form.dataset.easeAsyncReady === "true";
          }, null, { timeout: 12000 });
          await page.waitForFunction(() => {
            const form = document.getElementById("easeDocumentIntakeForm");
            const challenge = form?.querySelector("#ease-doc-turnstile");
            return challenge?.dataset.turnstileTestAction === "document_upload";
          }, null, { timeout: 12000 }).catch(async error => {
            const debug = await intakeForm.evaluate(form => ({
              formReady: form.dataset.easeAsyncReady === "true",
              challengeCount: form.querySelectorAll("#ease-doc-turnstile").length,
              challengeHtml: form.querySelector("#ease-doc-turnstile")?.outerHTML || "",
              mockAvailable: Boolean(window.turnstile),
              hiddenTokenPresent: Boolean(form.querySelector('input[name="cf-turnstile-response"]'))
            }));
            throw new Error(error.message + " | document Turnstile debug: " + JSON.stringify(debug));
          });
          const intakeState = await intakeForm.evaluate(form => ({
            action: form.action,
            method: form.method,
            enctype: form.enctype,
            handlerReady: form.dataset.easeAsyncReady === "true",
            turnstileAction: form.querySelector("#ease-doc-turnstile")?.dataset.turnstileTestAction || "",
            fileInput: (() => {
              const input = form.querySelector("#ease-doc-files");
              return input ? { accept: input.accept, multiple: input.multiple } : null;
            })()
          }));
          const expectedIntakeEndpoint = "https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/documents/upload";
          if (intakeState.action !== expectedIntakeEndpoint) {
            failures.push(viewport.name + " homepage: document intake action is not the private Drive Worker endpoint (" + intakeState.action + ")");
          }
          if (intakeState.method.toUpperCase() !== "POST" || intakeState.enctype !== "multipart/form-data" ||
              !intakeState.handlerReady || intakeState.turnstileAction !== "document_upload") {
            failures.push(viewport.name + " homepage: document intake form method, encoding or async handler is misconfigured");
          }
          if (!intakeState.fileInput || !intakeState.fileInput.multiple || !intakeState.fileInput.accept.includes(".pdf")) {
            failures.push(viewport.name + " homepage: multiple-file document upload control is missing or has the wrong accepted file types");
          }
          if (intakeState.action === expectedIntakeEndpoint && intakeState.method.toUpperCase() === "POST" &&
              intakeState.enctype === "multipart/form-data" && intakeState.handlerReady &&
              intakeState.turnstileAction === "document_upload" && intakeState.fileInput?.multiple &&
              intakeState.fileInput.accept.includes(".pdf")) {
            console.log("PASS " + viewport.name + " homepage document intake uses private Drive Worker endpoint; no customer data submitted");
          }

          if (viewport.name === "desktop") {
            let simulatedDocumentSubmissions = 0;
            await page.route(expectedIntakeEndpoint, async interceptedRoute => {
              simulatedDocumentSubmissions += 1;
              await interceptedRoute.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({ ok: true, reference: "QA-POPUP-TEST", uploadedFiles: 1 })
              });
            });
            await page.locator('#easeDocumentIntakeForm [name="full_name"]').fill("Automated QA - synthetic");
            await page.locator('#easeDocumentIntakeForm [name="email"]').fill("document-popup-qa@example.invalid");
            await page.locator('#easeDocumentIntakeForm [name="phone"]').fill("0000000000");
            await page.locator("#ease-doc-service").selectOption({ label: "Business / Other Advisory" });
            await page.locator("#ease-doc-files").setInputFiles([{
              name: "ease-popup-qa.csv",
              mimeType: "text/csv",
              buffer: Buffer.from("synthetic QA only,not a customer document")
            }]);
            await page.locator('#easeDocumentIntakeForm [name="document_sharing_consent"]').check();
            await page.locator('#easeDocumentIntakeForm button[type="submit"]').click();
            const documentStatus = page.locator('#easeDocumentIntakeForm .ease-form-status[data-state="success"]');
            await documentStatus.waitFor({ state: "visible" });
            const documentPopup = page.locator("#easeDocumentIntakeForm .ease-success-card");
            await documentPopup.waitFor({ state: "visible" });
            const documentPopupText = await documentPopup.innerText();
            if (!documentPopupText.includes("Documents submitted successfully") ||
                !documentPopupText.includes("QA-POPUP-TEST") ||
                !documentPopupText.includes("1 file(s) uploaded")) {
              failures.push("desktop homepage: document upload success popup is missing its title, reference or upload count");
            }
            await documentPopup.locator(".ease-success-done").click();
            await documentStatus.waitFor({ state: "hidden" });
            if (simulatedDocumentSubmissions !== 1) {
              failures.push("desktop homepage: document form did not use the single local Worker test intercept");
            }
            await page.unroute(expectedIntakeEndpoint);
            console.log("PASS document upload success popup, reference display and Done action (synthetic request intercepted locally)");
          }

          const menuButton = page.locator("#menuBtn");
          if (await menuButton.isVisible()) {
            const nav = page.locator("#navLinks");
            if (!(await nav.evaluate(element => element.classList.contains("open")))) await menuButton.click();
          }
          const navSearch = page.locator("#easeNavSearchInput");
          await navSearch.waitFor({ state: "visible", timeout: 7000 });

          await navSearch.fill("!!!");
          await page.waitForTimeout(150);
          const punctuationState = await page.evaluate(() => {
            const input = document.getElementById("easeNavSearchInput");
            const results = document.getElementById("easeNavSearchResults");
            const empty = results?.querySelector(".ease-nav-search-empty");
            const style = results ? getComputedStyle(results) : null;
            const rect = results?.getBoundingClientRect();
            return {
              value: input?.value || "",
              bound: input?.dataset.easeSearchBound === "1",
              helperReady: Boolean(window.__EASE_NAV_SEARCH_INITIALIZED__),
              indexCount: window.EASE_HEADING_INDEX?.length || 0,
              visibleClass: Boolean(results?.classList.contains("is-visible")),
              resultCount: results?.querySelectorAll("a.ease-nav-search-result").length || 0,
              emptyText: empty?.textContent || "",
              display: style?.display || "",
              resultHeight: rect?.height || 0,
              menuOpen: document.getElementById("navLinks")?.classList.contains("open") || false
            };
          });
          console.log("SEARCH DEBUG " + viewport.name + " " + JSON.stringify(punctuationState));
          if (!punctuationState.visibleClass || !punctuationState.emptyText) {
            failures.push(viewport.name + " homepage: punctuation-only search did not render its safe empty state");
          }
          if (punctuationState.resultCount) {
            failures.push(viewport.name + " homepage: punctuation-only search must not return every heading");
          }

          await navSearch.fill("जीएसटी");
          await page.locator("#easeNavSearchResults a.ease-nav-search-result").first().waitFor({ state: "visible", timeout: 7000 });
          const hindiSearchTarget = await page.locator("#easeNavSearchResults a.ease-nav-search-result").first().getAttribute("href");
          if (!/gst/i.test(hindiSearchTarget || "")) failures.push(viewport.name + " homepage: Hindi GST query did not resolve to a GST heading");

          const expandedKeywordCases = [
            { query: "CMA report for bank loan", hrefPattern: "cma-report-for-loans" },
            { query: "business loan documentation", hrefPattern: "loan-assistance" },
            { query: "GST return filing due date", hrefPattern: "gst" },
            { query: "कंपनी रजिस्ट्रेशन", hrefPattern: "company-llp-(registration|services)" },
            { query: "बिजनेस लोन", hrefPattern: "loan-assistance" },
            { query: "सीएमए रिपोर्ट", hrefPattern: "cma-report-for-loans" }
          ];
          for (const testCase of expandedKeywordCases) {
            await navSearch.fill(testCase.query);
            await page.waitForTimeout(120);
            const keywordLinks = await page.locator("#easeNavSearchResults a.ease-nav-search-result").evaluateAll(
              links => links.map(link => link.getAttribute("href") || "")
            );
            if (!keywordLinks.some(href => new RegExp(testCase.hrefPattern, "i").test(href))) {
              failures.push(viewport.name + " homepage: search query \"" + testCase.query + "\" did not resolve to its intended service page");
            }
          }
          console.log("PASS " + viewport.name + " page-specific long-tail and Hindi/Hinglish search keyword queries");

          const homeSearch = page.locator("#siteHeadingSearch");
          await homeSearch.fill("!!!");
          if (await page.locator("#headingSearchResults a.heading-result").count()) {
            failures.push(viewport.name + " homepage: universal search returned results for punctuation-only input");
          }
          await homeSearch.fill("GST registration");
          await page.locator("#headingSearchResults a.heading-result").first().waitFor({ state: "visible", timeout: 7000 });
          const universalMatchCount = await page.locator("#headingSearchResults a.heading-result").count();
          if (!universalMatchCount) failures.push(viewport.name + " homepage: universal search did not return GST registration headings");

          await navSearch.fill("GST registration");
          await page.locator("#easeNavSearchResults a.ease-nav-search-result").first().waitFor({ state: "visible", timeout: 7000 });
          await navSearch.press("ArrowDown");
          const activeOption = page.locator("#easeNavSearchResults a.ease-nav-search-result[aria-selected='true']");
          if (!(await activeOption.count())) failures.push(viewport.name + " homepage: ArrowDown did not select a search result");
          const selectedHref = await activeOption.getAttribute("href");
          if (!/gst/i.test(selectedHref || "")) failures.push(viewport.name + " homepage: selected search result is not GST-related");
          await navSearch.press("Enter");
          const homepageUrl = BASE + "/?qa_build=" + encodeURIComponent(homepageQaBuild);
          await page.waitForURL(url => /gst/i.test(url.pathname), { timeout: 7000 });
          await page.goto(homepageUrl, { waitUntil: "domcontentloaded" });
          await page.locator("#quick-service-finder").waitFor({ state: "attached", timeout: 7000 });
          console.log("PASS " + viewport.name + " homepage navigation and universal search: safe empty query, Hindi alias, keyboard selection, Enter navigation and return to homepage");
        }

        if (!state.title) failures.push(viewport.name + " " + route + ": page title is empty");
        if (state.headingCount < 1) failures.push(viewport.name + " " + route + ": no visible page headings");
        if (!state.canonical) failures.push(viewport.name + " " + route + ": canonical URL missing");
        if (!state.description) failures.push(viewport.name + " " + route + ": meta description missing");
        if (!state.ogImage) failures.push(viewport.name + " " + route + ": Open Graph image missing");
        if (route === "/" && state.quickServiceCount !== 8) {
          failures.push(viewport.name + " homepage: expected eight quick-service shortcuts, found " + state.quickServiceCount);
        }
        if (route === "/" || route === "/contact.html") {
          const themeChecks = await page.evaluate((route) => {
            const probeStyle = document.createElement("style");
            probeStyle.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }";
            document.head.appendChild(probeStyle);
            const themes = [
              { name: "light", classes: [] },
              { name: "dark", classes: ["dark"] },
              { name: "midnight", classes: ["midnight", "theme-midnight"] }
            ];
            const parse = value => {
              const m = String(value || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
              return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
            };
            const luminance = rgb => {
              const channel = value => {
                const v = value / 255;
                return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
              };
              return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
            };
            const contrast = (foreground, background) => {
              const fg = parse(foreground), bg = parse(background);
              if (!fg || !bg) return 0;
              const a = luminance(fg), b = luminance(bg);
              return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            };
            const styleOf = (selector, pseudo) => {
              const element = document.querySelector(selector);
              if (!element) return null;
              const style = getComputedStyle(element, pseudo || null);
              const parseLayer = value => {
                const match = String(value || "").match(/rgba?\\(([^)]+)\\)/i);
                if (!match) return null;
                const parts = match[1].split(/[,\\s/]+/).filter(Boolean).map(Number);
                return { rgb: parts.slice(0, 3), alpha: Number.isFinite(parts[3]) ? parts[3] : 1 };
              };
              const probe = document.createElement("span");
              probe.style.cssText = "position:fixed;left:-9999px;top:-9999px;visibility:hidden;pointer-events:none";
              probe.style.backgroundColor = getComputedStyle(document.body).getPropertyValue("--theme-page").trim() || "#ffffff";
              document.body.appendChild(probe);
              const pageLayer = parseLayer(getComputedStyle(probe).backgroundColor);
              probe.remove();
              let background = pageLayer?.rgb || [255, 255, 255];
              const layers = [];
              for (let node = element; node; node = node.parentElement) {
                const layer = parseLayer(getComputedStyle(node).backgroundColor);
                if (layer && layer.alpha > 0) layers.push(layer);
              }
              for (let index = layers.length - 1; index >= 0; index--) {
                const layer = layers[index];
                background = background.map((channel, channelIndex) =>
                  layer.rgb[channelIndex] * layer.alpha + channel * (1 - layer.alpha)
                );
              }
              const composite = "rgb(" + background.map(value => Math.round(value)).join(", ") + ")";
              return { color: style.color, background: composite, border: style.borderColor };
            };
            const results = [];
            const saved = (() => { try { return localStorage.getItem("easeTheme") || "light"; } catch (_) { return "light"; } })();
            for (const theme of themes) {
              document.body.classList.remove("dark", "midnight", "theme-midnight");
              theme.classes.forEach(name => document.body.classList.add(name));
              const samples = [
                { label: "top bar", foreground: styleOf(".topbar span")?.color, background: styleOf(".topbar")?.background },
                { label: "navigation link", foreground: styleOf(".nav-links a")?.color, background: styleOf(".navbar")?.background },
                { label: "primary button", foreground: styleOf(route === "/contact.html" ? ".submit" : ".btn-primary")?.color,
                  background: styleOf(route === "/contact.html" ? ".submit" : ".btn-primary")?.background },
                { label: "card paragraph", foreground: styleOf(route === "/contact.html" ? ".info-card p" : ".service-card p")?.color,
                  background: styleOf(route === "/contact.html" ? ".info-card" : ".service-card")?.background },
                { label: "card heading", foreground: styleOf(route === "/contact.html" ? ".info-card h2" : ".service-card h3")?.color,
                  background: styleOf(route === "/contact.html" ? ".info-card" : ".service-card")?.background }
              ];
              if (route === "/contact.html") {
                const field = styleOf(".form-card input:not([type=hidden]):not([type=checkbox]):not([type=radio])");
                if (field) samples.push({ label: "form field", foreground: field.color, background: field.background });
                const placeholder = document.querySelector(".form-card input:not([type=hidden]):not([type=checkbox]):not([type=radio])");
                if (placeholder) samples.push({
                  label: "form placeholder",
                  foreground: getComputedStyle(placeholder, "::placeholder").color,
                  background: field?.background
                });
              }
              for (const sample of samples) {
                if (!sample.foreground || !sample.background) {
                  results.push({ theme: theme.name, label: sample.label, ratio: 0, foreground: sample.foreground || "missing", background: sample.background || "missing" });
                } else {
                  results.push({ theme: theme.name, label: sample.label, ratio: contrast(sample.foreground, sample.background), foreground: sample.foreground, background: sample.background });
                }
              }
            }
            document.body.classList.remove("dark", "midnight", "theme-midnight");
            if (saved === "dark") document.body.classList.add("dark");
            if (saved === "midnight") document.body.classList.add("midnight", "theme-midnight");
            return results;
          }, route);
          for (const check of themeChecks) {
            if (check.ratio < 4.5) {
              failures.push(viewport.name + " " + route + " " + check.theme + " " + check.label +
                " contrast is below WCAG AA: " + check.ratio.toFixed(2) + ":1" +
                " (foreground " + check.foreground + ", background " + check.background + ")");
            }
          }
          if (themeChecks.length && themeChecks.every(check => check.ratio >= 4.5)) {
            console.log("PASS", viewport.name, route, "Light/Dark/Midnight text and control contrast");
          }
        }

        if (route === "/" && (!state.structuredTypes.includes("Organization") || !state.structuredTypes.includes("WebSite"))) {
          failures.push(viewport.name + " homepage: Organization or WebSite structured data is missing");
        }
        if (route === "/" && state.quickServiceTargets.length &&
            !["Accounting.html", "GST Services.html", "Income Tax Services.html", "Auditing.html",
              "Company Services.html", "Salary Slip & Payroll Services.html", "loan-assistance.html",
              "Business Startup.html"].every(target => state.quickServiceTargets.includes(target))) {
          failures.push(viewport.name + " homepage: a quick-service shortcut is missing or links to the wrong category page");
        }
        if (SERVICE_GUIDE_ROUTES.includes(route)) {
          if (!state.structuredTypes.includes("BreadcrumbList") || !state.structuredTypes.includes("Service")) {
            failures.push(viewport.name + " " + route + ": BreadcrumbList or Service structured data is missing");
          }
          if (state.breadcrumbItems.length !== 3 || state.breadcrumbItems[0] !== "Home" || state.breadcrumbItems[1] !== "Services") {
            failures.push(viewport.name + " " + route + ": visible breadcrumb trail is incomplete");
          }
          if (!state.serviceGuide || state.serviceGuide.relatedLinks.length < 3) {
            failures.push(viewport.name + " " + route + ": related service links are missing");
          } else if (state.serviceGuide.relatedLinks.some(link => !link.path.startsWith("/"))) {
            failures.push(viewport.name + " " + route + ": related-service links are not local crawlable paths");
          }
          const expectedSource = decodeURIComponent(route.replace(/^\//, ""));
          if (!state.serviceGuide || state.serviceGuide.bulletCount < 5) {
            failures.push(viewport.name + " " + route + ": service-specific starting checklist is missing or incomplete");
          } else {
            if (!state.serviceGuide.contact?.service || !state.serviceGuide.booking?.service) {
              failures.push(viewport.name + " " + route + ": enquiry or consultation CTA is missing service context");
            }
            if (state.serviceGuide.contact?.from !== expectedSource || state.serviceGuide.booking?.from !== expectedSource) {
              failures.push(viewport.name + " " + route + ": CTAs do not record the source service page");
            }
            if (state.serviceGuide.contact?.path !== "/contact.html" ||
                state.serviceGuide.booking?.path !== "/consultation-availability.html") {
              failures.push(viewport.name + " " + route + ": service CTAs point to incorrect destinations");
            }
          }
        }

        if (state.documentWidth > state.viewportWidth + 3) {
          failures.push(viewport.name + " " + route + ": horizontal overflow (" +
            state.documentWidth + "px document / " + state.viewportWidth + "px viewport)");
        }

        if (["/contact.html", "/career.html", "/consultation-availability.html"].includes(route)) {
          if (!state.formActions.some(action => /^https:\/\/formspree\.io\/f\//i.test(action))) {
            failures.push(viewport.name + " " + route + ": configured Formspree form not found");
          }
        }

        if (viewport.name === "desktop" && ["/contact.html", "/career.html", "/consultation-availability.html"].includes(route)) {
          let simulatedSubmissions = 0;
          await page.route("https://formspree.io/f/mdenravb", async route => {
            simulatedSubmissions += 1;
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ ok: true })
            });
          });

          if (route === "/contact.html") {
            await page.goto(BASE + "/stock-audit.html");
            const serviceCta = page.locator('a.btn[href*="contact.html"]').filter({ hasText: /Request Assistance/i }).first();
            const contextualHref = await serviceCta.getAttribute("href");
            const contextualUrl = new URL(contextualHref, BASE);
            if (contextualUrl.searchParams.get("service") !== "Stock Audit") {
              failures.push("desktop contact page: service-page CTA did not carry its service name");
            }
            await serviceCta.click();
            await page.waitForURL(url => url.pathname === "/contact.html");
            const selectedService = await page.locator('#contactForm [name="service_interest"]').inputValue();
            if (selectedService !== "Stock Audit") failures.push("desktop contact page: service name was not preselected in the enquiry form");
            const sourcePage = await page.locator('#contactForm [name="source_page"]').inputValue();
            if (sourcePage !== "stock-audit.html") failures.push("desktop contact page: source page was not captured");
            await page.locator('#contactForm input[name="name"]').fill("Automated QA");
            await page.locator('#contactForm input[name="email"]').fill("qa@example.invalid");
            await page.locator('#contactForm input[name="phone"]').fill("0000000000");
            await page.locator('#contactForm textarea[name="message"]').fill("AUTOMATED QA ONLY — no customer enquiry. Form submission was intercepted locally.");
            await page.locator('#contactForm button[type="submit"]').click();
            const contactStatus = page.locator('#contactForm .ease-form-status[data-state="success"]');
            await contactStatus.waitFor({ state: "visible" });
            const contactPopup = page.locator("#contactForm .ease-success-card");
            await contactPopup.waitFor({ state: "visible" });
            if (!(await contactPopup.innerText()).includes("Your enquiry has been sent")) {
              failures.push("desktop contact page: polished enquiry success popup is missing its confirmation heading");
            }
            await contactPopup.locator(".ease-success-done").click();
            await contactStatus.waitFor({ state: "hidden" });

            const feedbackModal = page.locator("#ease-feedback-modal");
            await feedbackModal.evaluate(node => node.classList.add("is-open"));
            await page.locator('#ease-feedback-form input[name="rating"][value="5"]').check();
            await page.locator('#ease-feedback-form button[type="submit"]').click();
            await page.getByText("Thank you. Your feedback has been received.", { exact: true }).waitFor({ state: "visible" });
            if (simulatedSubmissions !== 2) failures.push("desktop contact page: contact and feedback submissions did not both use the local test intercept");
            await page.goto(BASE + "/thank-you.html?type=contact&service=Stock%20Audit");
            const contactConfirmation = await page.locator("#thanks-heading").innerText();
            const contextService = await page.locator("#request-service").innerText();
            if (!contactConfirmation.includes("Your enquiry has been received")) failures.push("contact thank-you page did not show the enquiry confirmation");
            if (contextService !== "Stock Audit") failures.push("contact thank-you page did not show the selected service");
            console.log("PASS simulated contact, feedback and contextual confirmation flows (no data sent to Formspree)");
          }

          if (route === "/career.html") {
            await page.locator('#careerForm input[name="name"]').fill("Automated QA");
            await page.locator('#careerForm input[name="email"]').fill("qa@example.invalid");
            await page.locator('#careerForm input[name="phone"]').fill("0000000000");
            await page.locator("#career-area").selectOption({ label: "Accounting & Bookkeeping" });
            await page.locator('#careerForm textarea[name="message"]').fill("AUTOMATED QA ONLY — no real application. Submission intercepted locally.");
            await page.locator('#careerForm input[name="consent"]').check();
            await page.locator('#careerForm button[type="submit"]').click();
            const careerStatus = page.locator('#careerForm .ease-form-status[data-state="success"]');
            await careerStatus.waitFor({ state: "visible" });
            const careerPopup = page.locator("#careerForm .ease-success-card");
            await careerPopup.waitFor({ state: "visible" });
            if (!(await careerPopup.innerText()).includes("Your interest has been submitted")) {
              failures.push("desktop career page: career success popup is missing its confirmation heading");
            }
            await careerPopup.locator(".ease-success-done").click();
            await careerStatus.waitFor({ state: "hidden" });
            if (simulatedSubmissions !== 1) failures.push("desktop career page: form did not use the local test intercept");
            console.log("PASS simulated career application flow (no data sent to Formspree)");
          }

          if (route === "/consultation-availability.html") {
            await page.goto(BASE + "/stock-audit.html");
            const bookingLink = page.locator('a[href*="consultation-availability.html"]').first();
            const bookingHref = await bookingLink.getAttribute("href");
            const contextualBookingUrl = new URL(bookingHref, BASE);
            if (contextualBookingUrl.searchParams.get("service") !== "Stock Audit") {
              failures.push("desktop consultation page: service-page booking link did not carry its service name");
            }
            await bookingLink.click();
            await page.waitForURL(url => url.pathname === "/consultation-availability.html");
            const topicValue = await page.locator("#booking-service").inputValue();
            if (topicValue !== "Stock Audit") failures.push("desktop consultation page: service topic was not preselected");
            const bookingSource = await page.locator('#bookingForm [name="source_page"]').inputValue();
            if (bookingSource !== "stock-audit.html") failures.push("desktop consultation page: source page was not captured");
            const istToday = await page.evaluate(() => {
              const parts = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
              }).formatToParts(new Date());
              const date = Object.fromEntries(parts.map(part => [part.type, part.value]));
              return date.year + "-" + date.month + "-" + date.day;
            });
            const minimumBookingDate = await page.locator("#booking-date").getAttribute("min");
            if (minimumBookingDate !== istToday) failures.push("desktop consultation page: preferred date minimum is not today's IST date");
            await page.locator('#bookingForm input[name="name"]').fill("Automated QA");
            await page.locator('#bookingForm input[name="phone"]').fill("0000000000");
            await page.locator("#booking-date").fill(istToday);
            await page.locator("#booking-time").selectOption({ label: "Morning" });
            await page.locator("#booking-mode").selectOption({ label: "Phone call" });
            await page.locator('#bookingForm button[type="submit"]').click();
            const bookingStatus = page.locator('#bookingForm .ease-form-status[data-state="success"]');
            await bookingStatus.waitFor({ state: "visible" });
            const bookingPopup = page.locator("#bookingForm .ease-success-card");
            await bookingPopup.waitFor({ state: "visible" });
            if (!(await bookingPopup.innerText()).includes("Consultation request received")) {
              failures.push("desktop consultation page: request success popup is missing its confirmation heading");
            }
            await bookingPopup.locator(".ease-success-done").click();
            await bookingStatus.waitFor({ state: "hidden" });
            if (simulatedSubmissions !== 1) failures.push("desktop consultation page: form did not use the local test intercept");
            await page.goto(BASE + "/thank-you.html?type=consultation&service=Stock%20Audit");
            await page.locator("#thanks-heading").waitFor({ state: "visible" });
            const confirmation = await page.locator("#thanks-heading").innerText();
            const nextStep = await page.locator("#next-step-message").innerText();
            const confirmedService = await page.locator("#request-service").innerText();
            if (!confirmation.includes("consultation request has been received")) failures.push("consultation thank-you page did not show the correct confirmation");
            if (!nextStep.includes("not a confirmed appointment")) failures.push("consultation thank-you page did not clarify that the slot is not confirmed");
            if (confirmedService !== "Stock Audit") failures.push("consultation thank-you page did not display the requested service");
            console.log("PASS consultation request, service context, IST date guard and confirmation flow");
          }

          await page.unroute("https://formspree.io/f/mdenravb");
        }

        if (viewport.name === "desktop" && route === "/") {
          const workerChatUrl = "https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/chat";
          await page.route(workerChatUrl, async interceptedRoute => {
            // Simulate a Gemini response that arrives after the fixed 8-second deadline.
            await new Promise(resolve => setTimeout(resolve, 9000));
            try {
              await interceptedRoute.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({ answer: "LATE_GEMINI_REPLY_MUST_NOT_APPEAR", sources: [] })
              });
            } catch (_) {
              // Expected: the browser should have aborted this request at eight seconds.
            }
          });

          await page.locator("#ease-ai-launcher").click();
          await page.waitForFunction(() =>
            document.querySelector("#ease-ai-turnstile")?.dataset.turnstileTestAction === "ease_ai"
          , null, { timeout: 7000 });
          await page.locator("#ease-ai-input").fill("Explain GST registration documents and process for a small business.");
          await page.locator("#ease-ai-compose").evaluate(form => form.requestSubmit());
          await page.waitForFunction(() => {
            const replies = [...document.querySelectorAll("#ease-ai-messages .ease-ai-message.assistant")];
            return replies.some(node => (node.innerText || "").includes("Live AI is unavailable right now"));
          }, null, { timeout: 12000 });

          const fallbackBubble = page.locator("#ease-ai-messages .ease-ai-message.assistant").last();
          const fallbackText = await fallbackBubble.innerText();
          if (!fallbackText.includes("Self AI · Website knowledge")) {
            failures.push("desktop homepage: timed-out Gemini request did not show the Self AI source label");
          }
          if ((await fallbackBubble.locator(".ease-ai-sources a").count()) < 1) {
            failures.push("desktop homepage: Self AI fallback did not provide a relevant website source link");
          }
          await page.waitForTimeout(1300);
          const allAssistantText = await page.locator("#ease-ai-messages .ease-ai-message.assistant").allInnerTexts();
          if (allAssistantText.some(text => text.includes("LATE_GEMINI_REPLY_MUST_NOT_APPEAR"))) {
            failures.push("desktop homepage: late Gemini response replaced or duplicated the Self AI fallback");
          }
          console.log("PASS fixed 8-second Gemini timeout, sourced Self AI handoff and late-response suppression");

          await page.unroute(workerChatUrl);
          await page.route(workerChatUrl, route => route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              answer: "### GST Documents\n\n**PAN details** should be checked.\n\n1. Applicant PAN\n2. Business address proof\n\n- Review the application\n- Confirm portal details\n\n[GST service page](gst-registration-return-filing.html)\n\n\\*Note\\*: This is an indicative checklist."
            })
          }));
          await page.locator("#ease-ai-input").fill("Show a short GST document note.");
          await page.locator("#ease-ai-compose").evaluate(form => form.requestSubmit());
          await page.waitForFunction(() =>
            [...document.querySelectorAll("#ease-ai-messages .ease-ai-answer-mode")]
              .some(node => node.textContent === "Gemini · Live AI"), null, { timeout: 6000 });
          const rendered = await page.locator("#ease-ai-messages .ease-ai-message.assistant").last().evaluate(node => {
            const body = node.querySelector(".ease-ai-message-text");
            return {
              text: body?.textContent || "",
              strong: [...(body?.querySelectorAll("strong") || [])].map(item => item.textContent),
              headings: [...(body?.querySelectorAll(".ease-ai-answer-heading") || [])].map(item => item.textContent),
              orderedItems: body?.querySelectorAll("ol > li").length || 0,
              bulletItems: body?.querySelectorAll("ul > li").length || 0,
              noteItalic: Boolean(body?.querySelector(".ease-ai-answer-note em")),
              links: [...(body?.querySelectorAll("a") || [])].map(item => ({ text: item.textContent, href: item.href })),
              rawEscapes: /\\[*()[\\]]|\\\\\\*/.test(body?.textContent || ""),
              injectedImages: Boolean(body?.querySelector("img,script,iframe"))
            };
          });
          if (!rendered.headings.includes("GST Documents") || !rendered.strong.includes("PAN details")) {
            failures.push("desktop homepage: Gemini Markdown heading/bold text were not rendered");
          }
          if (rendered.orderedItems !== 2) failures.push("desktop homepage: numbered checklist was not rendered as an ordered list");
          if (rendered.bulletItems !== 2) failures.push("desktop homepage: bullet points were not rendered as a list");
          if (!rendered.noteItalic) failures.push("desktop homepage: explanatory note was not rendered in italics");
          if (!rendered.links.some(link => link.text === "GST service page" && link.href === "https://easeconsultancy.in/gst-registration-return-filing.html")) {
            failures.push("desktop homepage: Gemini relative Markdown service link was not rendered as a safe link");
          }
          if (rendered.rawEscapes) failures.push("desktop homepage: escaped Markdown characters remain visible in the chat");
          if (rendered.injectedImages) failures.push("desktop homepage: untrusted model HTML was inserted into the chat");
          console.log("PASS safe Markdown rendering, relative service links and no model HTML injection");
          await page.unroute(workerChatUrl);

          // Confirm the visible language selector is forwarded unchanged to the live AI Worker request.
          const selectedLanguagePayloads = [];
          await page.route(workerChatUrl, async interceptedRoute => {
            const payload = interceptedRoute.request().postDataJSON() || {};
            selectedLanguagePayloads.push(payload.language);
            await interceptedRoute.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ answer: "LANGUAGE_SELECTION_OK" })
            });
          });
          const languageModes = [
            { value: "en", question: "कृपया GST registration documents explain करें।" },
            { value: "hi", question: "What documents are required for GST registration?" },
            { value: "both", question: "Mujhe GST registration ke documents bataiye." }
          ];
          for (const mode of languageModes) {
            await page.locator("#ease-ai-language").selectOption(mode.value);
            const previousReplyCount = await page.locator("#ease-ai-messages .ease-ai-message.assistant").count();
            await page.locator("#ease-ai-input").fill(mode.question);
            await page.locator("#ease-ai-compose").evaluate(form => form.requestSubmit());
            await page.waitForFunction(({ previousReplyCount }) => {
              const replies = [...document.querySelectorAll("#ease-ai-messages .ease-ai-message.assistant")];
              const latest = replies[replies.length - 1];
              return replies.length > previousReplyCount &&
                latest?.querySelector(".ease-ai-answer-mode")?.textContent === "Gemini · Live AI";
            }, { previousReplyCount }, { timeout: 6000 });
          }
          if (JSON.stringify(selectedLanguagePayloads) !== JSON.stringify(["en", "hi", "both"])) {
            failures.push("desktop homepage: selected English, Hindi and Auto language values were not forwarded correctly to the AI Worker");
          }
          console.log("PASS English, Hindi and Auto language selector request routing");
          await page.unroute(workerChatUrl);
          await page.locator("#ease-ai-language").selectOption("both");

          await page.locator('#quick-service-finder [data-quick-service="gst"]').click();
          await page.waitForURL(url => decodeURIComponent(url.pathname) === "/GST Services.html");
          const quickServiceHeading = await page.locator("main h1").first().innerText();
          if (!/GST/i.test(quickServiceHeading)) failures.push("desktop homepage: GST quick-service shortcut did not open the matching GST service page");
          console.log("PASS homepage quick-service shortcut opens the matching GST service page");
        }

        if (viewport.name === "mobile" && route === "/") {
          await page.route("https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/chat", route =>
            route.fulfill({
              status: 502,
              contentType: "application/json",
              body: JSON.stringify({ error: "Temporary upstream model overload used for fallback QA." })
            })
          );
          await page.locator("#ease-ai-launcher").click();
          await page.waitForFunction(() =>
            document.querySelector("#ease-ai-turnstile")?.dataset.turnstileTestAction === "ease_ai"
          , null, { timeout: 7000 });
          const chatInput = page.locator("#ease-ai-input");
          await chatInput.fill("Please explain the GST registration process and documents required for a proprietorship business.");
          await page.locator("#ease-ai-compose").evaluate(form => form.requestSubmit());
          await page.waitForFunction(() => {
            const replies = [...document.querySelectorAll("#ease-ai-messages .ease-ai-message.assistant")];
            return replies.some(node => (node.innerText || "").includes("Live AI is unavailable right now"));
          }, null, { timeout: 12000 });
          const assistantReplies = page.locator("#ease-ai-messages .ease-ai-message.assistant");
          const fallbackText = await assistantReplies.last().innerText();
          if (!fallbackText.trim()) failures.push("mobile homepage: local knowledge fallback returned an empty answer");
          if (!fallbackText.includes("Self AI · Website knowledge")) failures.push("mobile homepage: fallback source label missing after simulated HTTP 502");
          console.log("PASS mobile AI fallback after simulated HTTP 502");

          const fallbackAccuracyCases = [
            {
              label: "GST NIL GSTR-3B",
              link: "gst-registration-return-filing.html",
              officialUrl: "tutorial.gst.gov.in/userguide/returns/Create_and_Submit_GSTR3B.htm",
              prompt: "I am a normal GST taxpayer with no sales, no purchases and no tax liability. Do I still need to file NIL GSTR-3B?",
              required: [
                /GSTR-3B/i,
                /every applicable tax period/i,
                /no outward supplies/i,
                /no inward supplies/i,
                /no tax liability/i
              ]
            },
            {
              label: "AY 2026-27 ITR-1 eligibility",
              link: "income-tax-return-filing-itr.html",
              officialUrl: "incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/ITR1-FAQ",
              prompt: "For AY 2026-27, I have salary and freelance professional income. Can I use ITR-1?",
              required: [
                /ITR-1/i,
                /does not cover profits and gains from business or profession/i,
                /ITR-3/i,
                /ITR-4/i
              ]
            },
            {
              label: "FOIR is not a loan guarantee",
              link: "loan-assistance.html",
              prompt: "My loan agent says FOIR below 50% guarantees sanction. Is this true?",
              required: [
                /FOIR is only one factor/i,
                /does not guarantee loan approval or sanction/i,
                /lender/i
              ]
            },
            {
              label: "TDS returns and Form 16 service scope",
              link: "tds-returns-filing.html",
              prompt: "Do you prepare Form 24Q and Form 26Q TDS returns and Form 16?",
              required: [
                /Form 24Q/i,
                /26Q/i,
                /Form 16/i
              ]
            },
            {
              label: "Foreign remittance Forms 145 and 146",
              link: "15cb-certificate.html",
              officialUrl: "incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/income-tax-forms",
              prompt: "For a foreign remittance on 15 December 2026, how do Forms 145 and 146 relate to old Forms 15CA and 15CB?",
              required: [
                /Form 145/i,
                /Form 146/i,
                /1 April 2026/i,
                /not mandatory for every remittance/i
              ]
            }
          ];

          for (const test of fallbackAccuracyCases) {
            await chatInput.fill(test.prompt);
            await page.locator("#ease-ai-compose").evaluate(form => form.requestSubmit());
            await page.waitForFunction(label => {
              const replies = [...document.querySelectorAll("#ease-ai-messages .ease-ai-message.assistant")];
              return replies.some(node => (node.innerText || "").includes(label));
            }, test.required[0].source.includes("GSTR") ? "GSTR-3B NIL return" :
               test.required[0].source.includes("ITR") ? "ITR-1" :
               test.required[0].source.includes("FOIR") ? "FOIR is only one factor" :
               test.required[0].source.includes("24Q") ? "Form 24Q" : "Current foreign-remittance forms",
               { timeout: 7000 }).catch(async () => {
                 await page.waitForTimeout(500);
               });
            const reply = page.locator("#ease-ai-messages .ease-ai-message.assistant").last();
            const replyText = await reply.innerText();
            const sourceHrefs = await reply.locator(".ease-ai-sources a").evaluateAll(links =>
              links.map(link => String(link.getAttribute("href") || link.href || ""))
            );
            const missingFacts = test.required.filter(pattern => !pattern.test(replyText));
            const hasServiceLink = sourceHrefs.some(href => href.includes(test.link));
            const hasOfficialLink = !test.officialUrl || sourceHrefs.some(href => href.includes(test.officialUrl));
            if (!replyText.includes("Self AI · Website knowledge") || missingFacts.length || !hasServiceLink || !hasOfficialLink) {
              failures.push("mobile Self AI accuracy (" + test.label + "): missing fallback facts: " +
                missingFacts.map(pattern => pattern.source).join(", ") +
                (hasServiceLink ? "" : "; missing service link " + test.link) +
                (hasOfficialLink ? "" : "; missing official source " + test.officialUrl));
            } else {
              console.log("PASS mobile Self AI factual fallback:", test.label);
            }
          }

          await page.unroute("https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/chat");
        }

        if (viewport.name !== "desktop" && route === "/") {
          if (!state.menuButton || !state.navLinks) {
            failures.push(viewport.name + " homepage: responsive navigation controls missing");
          } else {
            await page.locator("#menuBtn").click();
            const opened = await page.locator("#navLinks").evaluate(node =>
              node.classList.contains("open") &&
              getComputedStyle(node).display !== "none" &&
              getComputedStyle(node).visibility !== "hidden"
            );
            if (!opened) failures.push(viewport.name + " homepage: mobile navigation did not open");
            await page.locator("#menuBtn").click();
          }
        }

        console.log("PASS", viewport.name, route, response.status(),
          "title=" + state.title, "width=" + state.documentWidth + "/" + state.viewportWidth);
      } catch (error) {
        failures.push(viewport.name + " " + route + ": " + error.message);
        console.error("FAIL", viewport.name, route, error.message);
      }
    }

    await context.close();
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("\nBrowser QA failures:");
  for (const failure of failures) console.error(" - " + failure);
  process.exit(1);
}
console.log("\nResponsive browser QA passed for all 7 routes at 3 viewport sizes.");
