/* Shared Ease Consultancy heading search for the navigation and homepage search box. */
(() => {
  "use strict";

  if (window.__EASE_NAV_SEARCH_INITIALIZED__) return;
  window.__EASE_NAV_SEARCH_INITIALIZED__ = true;

  // Accessible landmarks, skip navigation and consistent heading hierarchy.
  // This preserves the existing visual heading styles while exposing the correct
  // semantic level to assistive technology.
  const enhancePageAccessibility = () => {
    const main = document.querySelector("main, [role=\"main\"]");
    if (main) {
      if (!main.id) {
        main.id = document.getElementById("main-content") ? "ease-primary-main" : "main-content";
      }
      if (!document.querySelector(".ease-skip-link")) {
        const skip = document.createElement("a");
        skip.className = "ease-skip-link";
        skip.href = "#" + main.id;
        skip.textContent = "Skip to main content";
        document.body.insertBefore(skip, document.body.firstChild);
      }
    }

    document.querySelectorAll(".topbar, div.top").forEach((element, index) => {
      if (!element.hasAttribute("role")) element.setAttribute("role", "region");
      if (!element.hasAttribute("aria-label")) {
        element.setAttribute("aria-label", index === 0 ? "Site information" : "Page information");
      }
    });

    document.querySelectorAll("nav.navbar").forEach(element => {
      if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
        element.setAttribute("aria-label", "Primary navigation");
      }
    });
    document.querySelectorAll("nav.calculator-category-nav, .calculator-category-nav").forEach(element => {
      if (!element.hasAttribute("role")) element.setAttribute("role", "navigation");
      if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
        element.setAttribute("aria-label", "Calculator tools navigation");
      }
    });
    document.querySelectorAll(".breadcrumb").forEach(element => {
      if (!element.hasAttribute("role")) element.setAttribute("role", "navigation");
      if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
        element.setAttribute("aria-label", "Breadcrumb");
      }
    });
    document.querySelectorAll("footer nav").forEach(element => {
      if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
        element.setAttribute("aria-label", "Footer navigation");
      }
    });

    const quickContact = document.getElementById("ease-contact-cta");
    if (quickContact) {
      if (!quickContact.hasAttribute("role")) quickContact.setAttribute("role", "region");
      if (!quickContact.hasAttribute("aria-label")) quickContact.setAttribute("aria-label", "Quick contact options");
    }

    const calculatorIntro = document.getElementById("suite");
    if (calculatorIntro) {
      const heading = calculatorIntro.querySelector("h1, h2");
      if (heading) {
        if (!heading.id) heading.id = "calculator-overview-heading";
        if (!calculatorIntro.hasAttribute("aria-labelledby")) calculatorIntro.setAttribute("aria-labelledby", heading.id);
      } else if (!calculatorIntro.hasAttribute("aria-label")) {
        calculatorIntro.setAttribute("aria-label", "Finance calculator overview");
      }
    }

    const assistant = document.getElementById("ease-ai-assistant");
    if (assistant) {
      if (!assistant.hasAttribute("role")) assistant.setAttribute("role", "region");
      if (!assistant.hasAttribute("aria-label")) assistant.setAttribute("aria-label", "Ease AI assistant");
    }

    let previousLevel = 0;
    document.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach(heading => {
      const nativeLevel = Number(heading.tagName.slice(1));
      let effectiveLevel = nativeLevel;
      if (previousLevel > 0 && nativeLevel > previousLevel + 1) {
        effectiveLevel = previousLevel + 1;
        heading.setAttribute("role", "heading");
        heading.setAttribute("aria-level", String(effectiveLevel));
      }
      previousLevel = effectiveLevel;
    });
  };

  enhancePageAccessibility();

  // Standardise primary navigation links on every page using the shared controller.
  // Keep document submission, heading search and theme controls in their existing positions.
  const normalizePrimaryNavigation = () => {
    const nav = document.querySelector("nav.navbar");
    const navLinks = nav && nav.querySelector(".nav-links");
    if (!nav || !navLinks) return;

    nav.setAttribute("aria-label", "Primary navigation");
    const items = [
      { key: "home", label: "Home", href: "index.html" },
      { key: "services", label: "Services", href: "services.html" },
      { key: "calculator", label: "Calculator", href: "finance.html" },
      { key: "about", label: "About Us", href: "about.html" },
      { key: "updates", label: "Business Updates", href: "updates.html" },
      { key: "contact", label: "Contact Us", href: "contact.html" }
    ];
    const isList = /^(UL|OL)$/i.test(navLinks.tagName);
    const records = new Map();

    const identifyLink = link => {
      const label = String(link.textContent || "")
        .replace(/\s+/g, " ")
        .trim()
        .toLocaleLowerCase("en-IN");
      let pathname = "";
      const rawHref = String(link.getAttribute("href") || "").trim();
      try {
        pathname = decodeURIComponent(new URL(rawHref, window.location.href).pathname)
          .replace(/^\/+/, "")
          .toLocaleLowerCase("en-IN");
      } catch (_) {
        pathname = rawHref.split(/[?#]/, 1)[0].replace(/^\/+/, "").toLocaleLowerCase("en-IN");
      }
      return items.find(item =>
        label === item.label.toLocaleLowerCase("en-IN") ||
        pathname === item.href.toLocaleLowerCase("en-IN") ||
        (item.key === "home" && pathname === "")
      ) || null;
    };

    [...navLinks.children].forEach(node => {
      if (node.matches(".ease-submit-documents-item, .ease-nav-search-item") ||
          node.querySelector(".ease-submit-documents-item, .ease-nav-search-item")) return;

      const link = node.matches("a") ? node : node.querySelector(":scope > a");
      if (!link) return;

      const item = identifyLink(link);
      const nodeToKeep = node.tagName.toLowerCase() === "li" && link.parentElement === node
        ? node
        : link;
      if (!item || records.has(item.key)) {
        nodeToKeep.remove();
        return;
      }

      link.textContent = item.label;
      link.setAttribute("href", item.href);
      records.set(item.key, { node: nodeToKeep, link });
    });

    items.forEach(item => {
      if (records.has(item.key)) return;
      const link = document.createElement("a");
      link.href = item.href;
      link.textContent = item.label;
      const node = isList ? document.createElement("li") : link;
      if (isList) node.appendChild(link);
      records.set(item.key, { node, link });
    });

    const supportStart = [...navLinks.children].find(node =>
      node.matches(".ease-submit-documents-item, .ease-nav-search-item") ||
      node.querySelector(".ease-submit-documents-item, .ease-nav-search-item, .mode-toggle")
    ) || null;

    items.forEach(item => {
      const record = records.get(item.key);
      navLinks.insertBefore(record.node, supportStart);
    });

    let currentFile = window.location.pathname.split("/").pop() || "index.html";
    try { currentFile = decodeURIComponent(currentFile); } catch (_) {}
    currentFile = currentFile.toLocaleLowerCase("en-IN");
    const activeKey = currentFile === "" || currentFile === "index.html" ? "home"
      : currentFile === "services.html" ? "services"
      : currentFile === "finance.html" ? "calculator"
      : currentFile === "about.html" ? "about"
      : currentFile === "updates.html" ? "updates"
      : currentFile === "contact.html" || currentFile === "consultation-availability.html" ? "contact"
      : "services";

    items.forEach(item => {
      const link = records.get(item.key).link;
      const active = item.key === activeKey;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  };

  normalizePrimaryNavigation();

  // Reduce repeated service-title headings without changing service scope or copy.
  // Many service pages repeat the H1 in the hero summary card and again in the
  // service-details section. Give those secondary headings useful labels.
  const normalizeDuplicateServiceHeadings = () => {
    const main = document.querySelector("main");
    const primaryHeading = main && main.querySelector("h1");
    if (!primaryHeading) return;

    const tidy = value => String(value || "")
      .toLocaleLowerCase("en-IN")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
    const primaryTitle = tidy(primaryHeading.textContent);
    if (!primaryTitle) return;

    let currentFile = window.location.pathname.split("/").pop() || "index.html";
    try { currentFile = decodeURIComponent(currentFile); } catch (_) {}
    currentFile = currentFile.toLocaleLowerCase("en-IN");

    const index = Array.isArray(window.EASE_HEADING_INDEX) ? window.EASE_HEADING_INDEX : [];
    const repeated = [...main.querySelectorAll("h2, h3, h4, h5, h6")]
      .filter(heading => tidy(heading.textContent) === primaryTitle);

    repeated.forEach(heading => {
      const heroCard = heading.closest(".hero-card");
      const sectionHead = heading.closest(".head, .section-head");
      if (!heroCard && !sectionHead) return;
      if (heading.closest(".ease-faq-section")) return;

      let label = "At a glance";
      if (!heroCard && sectionHead) {
        const context = sectionHead.querySelector("small, .kicker");
        const contextText = tidy(context && context.textContent);
        if (contextText.includes("certificate")) label = "Certificate overview";
        else if (contextText.includes("process")) label = "Process overview";
        else label = "Service overview";
      }

      heading.textContent = label;
      if (!heading.id) return;

      index.forEach(entry => {
        const href = String(entry.href || "");
        const hashIndex = href.indexOf("#");
        if (hashIndex < 0) return;
        const targetFile = href.slice(0, hashIndex).toLocaleLowerCase("en-IN");
        const targetId = href.slice(hashIndex + 1);
        if (targetFile === currentFile && targetId === heading.id) {
          entry.heading = label;
        }
      });
    });
  };

  normalizeDuplicateServiceHeadings();

  const rawSource = Array.isArray(window.EASE_HEADING_INDEX) ? window.EASE_HEADING_INDEX : [];
  const pageTitles = window.EASE_HEADING_TITLES || {};
  const normalize = value => String(value || "")
    .toLocaleLowerCase("en-IN")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

  // The search index is site-wide. Keep a page's H1 as its primary service
  // result and avoid showing the same H1 text again as a duplicate H2/H3 hit.
  const h1TitleByFile = new Map();
  rawSource.forEach(entry => {
    if (String(entry.level || "").toUpperCase() !== "H1" || h1TitleByFile.has(entry.file)) return;
    h1TitleByFile.set(entry.file, normalize(entry.heading));
  });
  const source = rawSource.filter(entry => entry.file !== "Owner Profile Page.html").filter(entry => {
    if (String(entry.level || "").toUpperCase() === "H1") return true;
    const pageTitle = h1TitleByFile.get(entry.file);
    return !pageTitle || normalize(entry.heading) !== pageTitle;
  });

  // Common Hindi terms map to the English headings currently published on the website.
  const aliases = [
    ["इनकम टैक्स", "income tax"], ["बहीखाता", "bookkeeping"], ["हिसाब किताब", "accounting bookkeeping"],
    ["लेखा", "accounting"], ["जीएसटी", "gst"], ["टैक्स", "tax"], ["आयकर", "income tax"],
    ["लोन", "loan"], ["ऋण", "loan"], ["कर्ज", "loan"], ["ऑडिट", "audit"], ["लेखापरीक्षा", "audit"],
    ["कंपनी", "company"], ["एलएलपी", "llp"], ["रिटर्न", "return"], ["वेतन", "salary"],
    ["सैलरी", "salary"], ["पेरोल", "payroll"], ["स्टार्टअप", "startup"], ["वित्त", "finance"],
    ["पीएफ", "pf"], ["ईएसआईसी", "esic"], ["टीडीएस", "tds"], ["एमसीए", "mca"],
    ["डीएससी", "dsc"], ["ब्याज", "interest"], ["किस्त", "emi"],
    ["जीएसटी रिटर्न", "gst return filing"], ["आईटीआर", "itr"], ["इनकम टैक्स रिटर्न", "income tax return"],
    ["कंपनी रजिस्ट्रेशन", "company registration"], ["सैलरी स्लिप", "salary slip"],
    ["परियोजना रिपोर्ट", "project report"], ["सीएमए रिपोर्ट", "cma report"],
    ["पीएफ ईएसआई", "pf esi"], ["बिजनेस लोन", "business loan"]
  ].sort(([a], [b]) => b.length - a.length);

  const expandAliases = value => {
    let query = String(value || "").toLocaleLowerCase("en-IN");
    for (const [sourceTerm, replacement] of aliases) {
      query = query.split(sourceTerm).join(replacement);
    }
    return query;
  };

  const index = source
    .filter(item => item && typeof item.heading === "string" && typeof item.href === "string" && item.href)
    .map(item => ({ ...item, _normalHeading: normalize(item.heading) }))
    .filter(item => item._normalHeading);

  // Search aliases are page-specific. They improve the website search experience
  // without adding hidden keyword blocks or repeating unrelated terms on every page.
  const pageSearchKeywords = {
    "index.html": ["accounting consultancy India", "online tax consultant India", "gst consultant India", "income tax consultant", "business finance advisory"],
    "services.html": ["accounting services", "gst registration", "gst return filing", "itr filing", "tds return", "audit services", "company registration", "payroll services", "business advisory"],
    "contact.html": ["online accountant consultation", "online GST consultant", "online tax consultant India", "online accounting consultant India", "online consultancy India", "remote accounting support India"],
    "Accounting.html": ["accounting services India", "bookkeeping services", "bookkeeping accountant", "bank reconciliation", "financial statements", "receivables and payables", "inventory accounting", "mis reports", "tally accounting", "cloud accounting"],
    "GST Services.html": ["gst consultant India", "gst registration India", "gst return filing India", "gstr 1 filing", "gstr 3b filing", "gst annual return", "nil gst return", "input tax credit reconciliation", "gst compliance"],
    "gst-services.html": ["gst registration", "gst return filing", "gstr 1 filing", "gstr 3b filing", "gst annual return", "nil return filing", "gst compliance"],
    "gst-registration-return-filing.html": ["gst registration India", "gst return filing India", "gst return filing date", "gst return filing due date", "gst annual return filing", "gst nil return filing", "gstr 1", "gstr 3b", "input tax credit reconciliation"],
    "Income Tax Services.html": ["online income tax consultant India", "income tax return filing", "itr filing India", "tds return filing", "form 16", "advance tax", "income tax notice", "tax scrutiny"],
    "income-tax-return-filing-itr.html": ["itr filing India", "income tax return filing", "itr 1", "itr 2", "itr 3", "itr 4", "salary itr", "freelancer itr", "professional income tax return", "itr filing due date", "late itr filing"],
    "tds-returns-filing.html": ["tds return filing India", "tds filing", "form 24q", "form 26q", "form 27q", "tds correction statement", "form 16", "form 16a"],
    "Auditing.html": ["audit services India", "statutory audit", "tax audit section 44ab", "internal audit", "gst audit", "stock audit", "concurrent audit", "process audit", "audit assurance"],
    "tax-audit-44ab.html": ["tax audit", "section 44ab tax audit", "tax audit support India"],
    "internal-audit.html": ["internal audit services", "internal control review", "process audit"],
    "gst-audit.html": ["gst audit", "gst return reconciliation", "gst compliance review"],
    "stock-audit.html": ["stock audit", "inventory audit", "physical stock verification"],
    "process-audit.html": ["process audit", "operational audit", "internal controls"],
    "Company Services.html": ["company registration India", "private limited company registration", "llp registration", "mca filing", "roc annual filing", "director kyc"],
    "company-llp-services.html": ["company registration India", "llp registration", "company incorporation", "mca annual filing", "roc compliance", "director kyc", "company strike off"],
    "company-llp-registration.html": ["private limited company registration", "company incorporation", "llp registration", "mca name approval"],
    "mca-filings-director-kyc.html": ["mca filing", "roc filing", "director kyc", "dir 3 kyc", "annual return company"],
    "Salary Slip & Payroll Services.html": ["payroll services India", "payroll processing", "salary slip generation", "payslip processing", "salary structuring", "form 16", "pf esi compliance"],
    "payroll-processing.html": ["payroll processing India", "salary processing", "salary slip generation", "payslip", "leave attendance payroll", "pf esi payroll compliance", "form 16"],
    "monthly-salary-slip.html": ["salary slip generation", "monthly payslip", "salary certificate"],
    "pf-esi-registration.html": ["pf registration", "esi registration", "epfo employer compliance", "esic employer registration"],
    "Business Startup.html": ["startup advisory India", "business plan", "business project report", "feasibility study", "dpiit startup recognition", "startup funding documentation"],
    "project-reports.html": ["business project report India", "project report for business loan", "project report format", "project cost", "financial projections", "working capital requirement"],
    "cma-report-for-loans.html": ["cma report for bank loan", "cma report format", "cma report full form", "cma data preparation", "working capital assessment", "projected balance sheet"],
    "loan-assistance.html": ["business loan documentation India", "small business loan documents", "term loan documentation", "machinery loan proposal", "business loan project report", "working capital loan", "cash flow projection"],
    "finance.html": ["emi calculator", "business loan emi calculator", "foir calculator", "loan eligibility calculator", "repayment calculator", "working capital calculator"],
    "Certifications.html": ["net worth certificate", "turnover certificate", "fund utilisation certificate", "capital gain certificate", "financial certificate documentation"],
    "15cb-certificate.html": ["form 146", "form 15cb", "15cb certificate", "foreign remittance tax certificate", "form 145", "15ca 15cb"],
    "net-worth-certificate.html": ["net worth certificate", "personal net worth statement", "financial position certificate"],
    "turnover-certificate.html": ["turnover certificate", "gross turnover certificate", "sales turnover certificate"],
    "msme-udyam.html": ["msme registration", "udyam registration", "udyam certificate", "msme registration consultant"],
    "small services.html": ["pan card services", "tan services", "msme udyam registration", "fssai license", "iec code", "digital signature certificate"],
    "Other Tax Services.html": ["professional tax registration", "professional tax challan", "pt return filing", "professional tax compliance"],
    "professional-tax-pt.html": ["professional tax registration", "professional tax return", "pt challan filing"],
    "Representation Litigation.html": ["income tax notice reply", "gst notice reply", "income tax appeal", "gst appeal", "faceless assessment", "tax litigation support"],
    "income-tax-representation.html": ["income tax notice reply", "income tax scrutiny reply", "income tax appeal", "faceless assessment support"],
    "gst-representation.html": ["gst notice reply", "gst appeal", "gst representation", "gst scrutiny reply"],
    "appeal-filing.html": ["income tax appeal filing", "gst appeal filing", "cit appeal", "itat appeal"],
    "it-scrutiny-replies.html": ["income tax scrutiny reply", "income tax notice response", "tax notice reply"],
    "updates.html": ["gst updates india", "income tax updates", "cbdt notification", "mca compliance updates", "rbi circular updates", "sebi updates", "epfo notifications"],
    "Extra Advisory Services.html": ["wealth and estate planning", "succession planning", "cash flow forecasting", "franchise advisory", "strategic business advisory"],
    "Finance and Loan.html.html": ["finance calculator suite", "loan emi calculator", "pre emi calculator", "repayment schedule", "loan repayment calculator"],
    "about.html": ["about ease consultancy", "consultancy profile", "business background", "our approach", "accounting tax consultancy India"],
    "advance-tax-planning.html": ["advance tax calculation", "advance tax instalments", "income tax planning", "advance tax payment"],
    "business-model-setup.html": ["business model design", "business model setup", "operating model", "startup business setup"],
    "business-valuation.html": ["business valuation", "company valuation", "enterprise valuation", "business valuation report"],
    "capital-gain-certificate.html": ["capital gains certificate", "capital gains calculation", "property sale capital gains", "share sale capital gains"],
    "career.html": ["careers at ease consultancy", "jobs", "career opportunities", "work with us", "job application"],
    "cash-flow-forecasting.html": ["cash flow forecast", "cash flow projection", "liquidity forecast", "cash flow planning"],
    "closure-strike-off.html": ["company closure", "llp closure", "company strike off", "mca strike off", "business closure"],
    "cloud-accounting.html": ["cloud accounting", "online bookkeeping", "accounting software", "remote accounting"],
    "concurrent-audit.html": ["concurrent audit", "bank concurrent audit", "branch audit", "transaction audit"],
    "consultation-availability.html": ["book consultation", "appointment request", "schedule consultation", "consultation availability"],
    "credit-rating-support.html": ["credit rating support", "credit rating agency", "rating documentation", "credit rating advisory"],
    "digital-signature-dsc.html": ["digital signature certificate", "dsc application", "dsc renewal", "digital signature"],
    "dpiit-registration.html": ["dpiit registration", "startup india recognition", "startup recognition", "dpiit certificate"],
    "dsc-for-itr.html": ["dsc for itr", "digital signature for income tax return", "itr digital signature", "income tax e verification"],
    "due-diligence.html": ["financial due diligence", "business due diligence", "transaction due diligence", "records review"],
    "e-invoice-e-way-bill.html": ["gst e invoice", "e way bill", "eway bill generation", "e invoicing compliance"],
    "e-invoicing-setup.html": ["e invoice setup", "einvoice software setup", "irn integration", "e invoicing implementation"],
    "embassy-immigration-certification.html": ["embassy attestation", "immigration document certification", "foreign document certification", "certificate for overseas use"],
    "equalisation-levy.html": ["equalisation levy", "digital services tax", "non resident digital services", "equalisation levy compliance"],
    "erp-crm-integration.html": ["erp integration", "crm integration", "business software integration", "accounting system integration"],
    "faceless-assessment.html": ["faceless income tax assessment", "income tax e proceedings", "assessment notice response", "faceless assessment support"],
    "feasibility-study.html": ["business feasibility study", "project feasibility report", "project viability assessment", "feasibility analysis"],
    "fema-it-companies-act-reports.html": ["fema reporting", "companies act reports", "regulatory certificates", "statutory reporting support"],
    "forensic-audit.html": ["forensic audit", "financial investigation", "transaction examination", "fraud risk review"],
    "form-16-generation.html": ["form 16 generation", "form 16 certificate", "salary tds certificate", "employee tax certificate"],
    "franchise-model-advisory.html": ["franchise business model", "franchise planning", "franchise setup advisory", "franchise model"],
    "fssai-license.html": ["fssai registration", "food business license", "fssai license renewal", "food license"],
    "fund-utilization-certificate.html": ["fund utilisation certificate", "fund utilization certificate", "grant utilisation certificate", "fund utilisation report"],
    "funding-support.html": ["startup funding support", "funding proposal", "investor funding", "fundraising documentation"],
    "gst-audit-annual-return.html": ["gst annual return", "gstr 9", "gstr 9c", "annual gst reconciliation", "year end gst compliance"],
    "iec-code.html": ["import export code", "iec registration", "dgft iec", "exporter importer registration"],
    "intangible-asset-valuation.html": ["intangible asset valuation", "brand valuation", "intellectual property valuation", "goodwill valuation"],
    "investor-pitch-deck.html": ["investor pitch deck", "startup pitch deck", "fundraising presentation", "investor presentation"],
    "legacy-tax-support.html": ["legacy tax matters", "old tax cases", "pending tax matters", "legacy tax compliance"],
    "loan-proposal-docs.html": ["loan proposal documents", "bank loan documentation", "business loan file", "loan application documents"],
    "loan-restructuring.html": ["loan restructuring", "debt restructuring", "repayment rescheduling", "loan repayment revision"],
    "pan-tan-services.html": ["pan card application", "pan correction", "tan application", "tax deduction account number"],
    "payroll-payslip-processing.html": ["payroll automation", "payslip generation", "salary slip processing", "attendance payroll integration"],
    "privacy-policy.html": ["privacy policy", "personal data handling", "data protection", "privacy request"],
    "professional-tax-compliance-review.html": ["professional tax review", "pt compliance review", "professional tax registration review", "pt records review"],
    "pt-challan-filing.html": ["professional tax challan", "pt challan payment", "professional tax payment", "pt return filing"],
    "salary-structuring.html": ["salary structure", "ctc breakup", "salary components", "payroll tax structuring"],
    "shop-act-registration.html": ["shop act registration", "shop and establishment registration", "shop establishment license"],
    "startup-share-valuation.html": ["startup valuation", "startup share valuation", "equity valuation", "share valuation"],
    "statutory-audit.html": ["statutory audit", "company statutory audit", "financial statement audit", "audit compliance"],
    "statutory-compliance.html": ["statutory compliance", "regulatory compliance", "annual statutory filing", "corporate compliance"],
    "strategic-advisory-business-continuity.html": ["business continuity planning", "business continuity plan", "strategic business advisory", "continuity strategy"],
    "succession-planning.html": ["business succession planning", "succession planning", "estate succession", "ownership transition"],
    "tally services.html": ["digital services", "accounting automation", "payroll automation", "erp crm integration", "cloud accounting"],
    "tally-accounting-setup.html": ["tally setup", "tally erp installation", "zoho books setup", "quickbooks setup", "accounting software setup"],
    "terms-disclaimer.html": ["service disclaimer", "terms of service", "website disclaimer", "professional service limitations"],
    "valuation.html": ["valuation services", "business valuation", "startup valuation", "share valuation"],
    "wealth-estate-planning.html": ["wealth planning", "estate planning", "succession planning", "financial planning"],
    "working-capital-monitoring.html": ["working capital monitoring", "cash flow tracking", "receivables monitoring", "liquidity management"]
  };

  const findMatches = rawQuery => {
    const normalized = normalize(expandAliases(rawQuery));
    const tokens = normalized.split(/\s+/).filter(Boolean);

    if (!tokens.length) return { reason: "characters", normalized, matches: [] };
    if (normalized.length < 2) return { reason: "short", normalized, matches: [] };
    if (!index.length) return { reason: "index", normalized, matches: [] };

    const headingMatches = index
      .filter(item => tokens.every(token => item._normalHeading.includes(token)))
      .map(item => {
        const heading = item._normalHeading;
        const score = heading === normalized ? 0 : heading.startsWith(normalized) ? 1 : 2;
        return { item, score };
      });
    const headingFiles = new Set(headingMatches.map(row => row.item.file));

    const keywordMatches = Object.entries(pageSearchKeywords)
      .filter(([file, terms]) => !headingFiles.has(file) &&
        tokens.every(token => normalize([file, pageTitles[file] || "", ...terms].join(" ")).includes(token)))
      .map(([file]) => ({
        item: {
          heading: pageTitles[file] || file.replace(/\.html$/i, "").replace(/[-_]/g, " "),
          file,
          level: "PAGE",
          href: file
        },
        score: 3
      }));

    const matches = [...headingMatches, ...keywordMatches];
    matches.sort((a, b) =>
      a.score - b.score ||
      a.item.heading.localeCompare(b.item.heading, "en-IN") ||
      a.item.file.localeCompare(b.item.file, "en-IN")
    );
    return { reason: matches.length ? "" : "empty", normalized, matches: matches.map(row => row.item) };
  };

  const statusText = result => {
    if (result.reason === "characters") return "Enter a service or page keyword using letters or numbers.";
    if (result.reason === "short") return "Enter at least two letters or numbers to search.";
    if (result.reason === "index") return "Search data could not be loaded. Please refresh the page.";
    if (result.reason === "empty") return "No matching service or page found. Try a shorter or different keyword.";
    return "";
  };

  const createStatusOption = message => {
    const empty = document.createElement("div");
    empty.className = "ease-nav-search-empty";
    empty.setAttribute("role", "option");
    empty.setAttribute("aria-disabled", "true");
    empty.textContent = message;
    return empty;
  };

  const navInput = document.getElementById("easeNavSearchInput");
  const navResults = document.getElementById("easeNavSearchResults");

  if (navInput && navResults && navInput.dataset.easeSearchBound !== "1") {
    navInput.dataset.easeSearchBound = "1";
    navInput.setAttribute("role", "combobox");
    navInput.setAttribute("aria-autocomplete", "list");
    navInput.setAttribute("aria-haspopup", "listbox");
    navInput.setAttribute("aria-controls", navResults.id);
    navInput.setAttribute("aria-expanded", "false");
    navResults.setAttribute("role", "listbox");
    navResults.setAttribute("aria-label", "Website heading search results");
    let activeIndex = -1;

    const getOptions = () => [...navResults.querySelectorAll("a.ease-nav-search-result")];
    const setExpanded = expanded => {
      navInput.setAttribute("aria-expanded", String(expanded));
      navResults.setAttribute("aria-hidden", String(!expanded));
    };
    const close = () => {
      activeIndex = -1;
      navResults.classList.remove("is-visible");
      navResults.replaceChildren();
      navInput.removeAttribute("aria-activedescendant");
      setExpanded(false);
    };
    const setActive = nextIndex => {
      const options = getOptions();
      if (!options.length) return;
      activeIndex = (nextIndex + options.length) % options.length;
      options.forEach((option, indexValue) => {
        const selected = indexValue === activeIndex;
        option.classList.toggle("is-active", selected);
        option.setAttribute("aria-selected", String(selected));
      });
      navInput.setAttribute("aria-activedescendant", options[activeIndex].id);
      options[activeIndex].scrollIntoView({ block: "nearest" });
    };
    const render = () => {
      activeIndex = -1;
      navInput.removeAttribute("aria-activedescendant");
      navResults.replaceChildren();
      const query = navInput.value.trim();
      if (!query) {
        close();
        return;
      }

      const result = findMatches(query);
      if (result.reason) {
        navResults.appendChild(createStatusOption(statusText(result)));
      } else {
        result.matches.slice(0, 15).forEach((item, indexValue) => {
          const pageTitleText = pageTitles[item.file] || item.title || item.file;
          const link = document.createElement("a");
          link.className = "ease-nav-search-result";
          link.href = item.href;
          link.id = "ease-nav-search-option-" + indexValue;
          link.setAttribute("role", "option");
          link.setAttribute("aria-selected", "false");
          link.setAttribute("aria-label", item.heading + " — " + pageTitleText);

          const heading = document.createElement("strong");
          heading.textContent = item.heading;
          const pageTitle = document.createElement("small");
          pageTitle.textContent = pageTitleText;
          link.append(heading, pageTitle);
          navResults.appendChild(link);
        });

        if (result.matches.length > 15) {
          const more = document.createElement("div");
          more.className = "ease-nav-search-empty";
          more.setAttribute("role", "option");
          more.setAttribute("aria-disabled", "true");
          more.textContent = "Showing the first 15 of " + result.matches.length + " matches. Add another keyword to narrow your search.";
          navResults.appendChild(more);
        }
      }

      navResults.classList.add("is-visible");
      setExpanded(true);
    };

    navInput.addEventListener("input", event => {
      if (!event.isComposing) render();
    });
    navInput.addEventListener("compositionend", render);
    navInput.addEventListener("focus", () => {
      if (navInput.value.trim()) render();
    });
    navInput.addEventListener("keydown", event => {
      const options = getOptions();
      if (event.key === "ArrowDown" && options.length) {
        event.preventDefault();
        setActive(activeIndex < 0 ? 0 : activeIndex + 1);
      } else if (event.key === "ArrowUp" && options.length) {
        event.preventDefault();
        setActive(activeIndex < 0 ? options.length - 1 : activeIndex - 1);
      } else if (event.key === "Enter" && options.length) {
        event.preventDefault();
        const target = options[activeIndex >= 0 ? activeIndex : 0];
        window.location.assign(target.href);
      } else if (event.key === "Escape") {
        close();
      }
    });
    document.addEventListener("click", event => {
      if (!event.target.closest(".ease-nav-search-item")) close();
    });
    setExpanded(false);
  }

  // The larger homepage search uses the same index, normalisation and Hindi aliases.
  const homeInput = document.getElementById("siteHeadingSearch");
  const homeResults = document.getElementById("headingSearchResults");
  const homeMeta = document.getElementById("headingSearchMeta");
  const homeClear = document.getElementById("clearHeadingSearch");

  if (homeInput && homeResults && homeMeta && homeClear && homeInput.dataset.easeSearchBound !== "1") {
    homeInput.dataset.easeSearchBound = "1";

    const renderHome = () => {
      const query = homeInput.value.trim();
      homeClear.hidden = !query;
      homeResults.replaceChildren();

      if (!query) {
        homeMeta.textContent = "Search by service, keyword or page across the website.";

        return;
      }

      const result = findMatches(query);
      if (result.reason) {
        homeMeta.textContent = statusText(result);

        return;
      }

      homeMeta.textContent = result.matches.length + " heading match" +
        (result.matches.length === 1 ? "" : "es") + " found across " +
        new Set(result.matches.map(item => item.file)).size + " page(s).";
      result.matches.slice(0, 24).forEach(item => {
        const link = document.createElement("a");
        link.className = "heading-result";
        link.href = item.href;
        link.setAttribute("role", "listitem");
        const copy = document.createElement("span");
        const heading = document.createElement("strong");
        heading.textContent = item.heading;
        const pageTitle = document.createElement("small");
        pageTitle.textContent = item.title;
        copy.append(heading, pageTitle);
        const level = document.createElement("span");
        level.className = "result-level";
        level.textContent = item.level;
        link.append(copy, level);
        homeResults.appendChild(link);
      });
      if (result.matches.length > 24) {
        const more = document.createElement("div");
        more.className = "heading-empty";
        more.textContent = "Showing the first 24 of " + result.matches.length +
          " heading matches. Add another keyword to narrow your search.";
        homeResults.appendChild(more);
      }

    };

    homeInput.addEventListener("input", renderHome);
    homeInput.addEventListener("compositionend", renderHome);
    homeInput.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        homeInput.value = "";
        renderHome();
      } else if (event.key === "Enter") {
        const first = homeResults.querySelector("a.heading-result");
        if (first) {
          event.preventDefault();
          window.location.assign(first.href);
        }
      }
    });
    homeClear.addEventListener("click", () => {
      homeInput.value = "";
      renderHome();
      homeInput.focus();
    });
  }
})();


/* Load the document-intake feature on the homepage and service pages.
 * The document module creates its form before the shared Formspree handler loads.
 */
(() => {
  "use strict";
  const raw = location.pathname.split("/").pop() || "index.html";
  let page = raw;
  try { page = decodeURIComponent(raw); } catch (_) {}
  page = page.trim().toLowerCase();
  const excluded = new Set([
    "contact.html", "about.html", "career.html", "consultation-availability.html",
    "privacy-policy.html", "terms-and-conditions.html", "terms-disclaimer.html",
    "thank-you.html", "updates.html", "404.html", "owner profile page.html"
  ]);
  if (excluded.has(page) || window.__EASE_DOCUMENT_INTAKE_LOADER__) return;
  window.__EASE_DOCUMENT_INTAKE_LOADER__ = true;

  const intake = document.createElement("script");
  intake.src = "/ease-document-intake.js?build=20261212-doc-intake-v2";
  intake.onload = () => {
    const handler = document.createElement("script");
    handler.src = "/ease-form-handler.js?build=20261214-success-popup-v1";
    document.head.appendChild(handler);
  };
  document.head.appendChild(intake);
})();


/* Site-wide customer document submission entry points. */
(() => {
  "use strict";
  const sourcePage = (() => {
    const raw = window.location.pathname.split("/").pop() || "index.html";
    try { return decodeURIComponent(raw).trim().slice(0, 120) || "index.html"; }
    catch (_) { return raw.trim().slice(0, 120) || "index.html"; }
  })();
  const uploadTarget = "/#ease-document-intake";
  const uploadHref = "/?source_page=" + encodeURIComponent(sourcePage) + uploadTarget.slice(1);

  if (!document.getElementById("ease-global-submit-documents-style")) {
    const style = document.createElement("style");
    style.id = "ease-global-submit-documents-style";
    style.textContent = `
      .ease-submit-documents-link {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        min-height: 40px;
        padding: 9px 12px !important;
        border: 1px solid var(--gold, #c89b3c);
        border-radius: 9px;
        background: var(--gold-soft, #f6ecd6);
        color: var(--navy, #0b1f33) !important;
        font-weight: 800 !important;
        white-space: nowrap;
        text-decoration: none !important;
      }
      .ease-submit-documents-link:hover {
        background: var(--gold, #c89b3c);
        color: #17202a !important;
      }
      body.dark .ease-submit-documents-link,
      body.midnight .ease-submit-documents-link {
        background: rgba(200, 155, 60, .13);
        color: var(--ink, #eef5fb) !important;
      }
      body.dark .ease-submit-documents-link:hover,
      body.midnight .ease-submit-documents-link:hover {
        background: var(--gold, #c89b3c);
        color: #17202a !important;
      }
      .ease-bottom-quicklinks .ease-submit-documents-footer-link {
        font-weight: 800;
      }
      /* Use the compact menu until the tablet viewport has enough room for every nav control. */
      @media (min-width: 721px) and (max-width: 1100px) {
        .navbar .nav-inner { flex-wrap: wrap !important; gap: 12px !important; }
        /* Match the page-local #menuBtn selector so tablet rules can reveal the hamburger. */
        .navbar #menuBtn, .navbar .menu-btn {
          display: inline-flex !important;
          visibility: visible !important;
          align-items: center !important;
          justify-content: center !important;
        }
        .navbar .nav-links {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          pointer-events: none !important;
          flex: 0 0 100% !important;
          width: 100% !important;
          min-width: 0 !important;
          flex-direction: column !important;
          align-items: stretch !important;
          padding: 8px 0 12px !important;
          gap: 5px !important;
        }
        .navbar .nav-links.open {
          display: flex !important;
          visibility: visible !important;
          opacity: 1 !important;
          pointer-events: auto !important;
        }
        .navbar .nav-links > li { display: block !important; flex: 0 0 auto !important; width: 100% !important; min-width: 0 !important; }
        .navbar .nav-links > li > a { display: flex !important; width: 100% !important; }
        .navbar .nav-links .ease-nav-search-item {
          display: block !important; flex: 0 0 auto !important; width: 100% !important;
          min-width: 0 !important; max-width: none !important; margin: 6px 0 !important; padding: 0 10px !important;
        }
        .navbar .nav-links .ease-nav-search { display: flex !important; width: 100% !important; min-width: 0 !important; min-height: 46px !important; }
        .navbar .nav-links .ease-nav-search input { display: block !important; flex: 1 1 auto !important; width: 100% !important; min-width: 60px !important; }
        .navbar .nav-links .mode-toggle { width: 100% !important; }
      }
      @media (max-width: 720px) {
        .ease-submit-documents-item { width: 100%; }
        .ease-submit-documents-item .ease-submit-documents-link {
          display: flex !important;
          width: 100%;
        }
      }
    `;
    document.head.appendChild(style);
  }

  const navLinks = document.querySelector(".navbar .nav-links");
  if (navLinks && !navLinks.querySelector("[data-ease-submit-documents='true']")) {
    const item = document.createElement("li");
    item.className = "ease-submit-documents-item";
    const link = document.createElement("a");
    link.className = "ease-submit-documents-link";
    link.href = uploadHref;
    link.textContent = "Submit Documents";
    link.dataset.easeSubmitDocuments = "true";
    link.setAttribute("aria-label", "Submit documents to Ease Consultancy");
    item.appendChild(link);
    const searchItem = navLinks.querySelector(".ease-nav-search-item");
    if (searchItem) navLinks.insertBefore(item, searchItem);
    else navLinks.appendChild(item);
  }

  document.querySelectorAll(".ease-bottom-quicklinks").forEach(quickLinks => {
    if (quickLinks.querySelector("[data-ease-submit-documents='true']")) return;
    const link = document.createElement("a");
    link.className = "ease-submit-documents-footer-link";
    link.href = uploadHref;
    link.dataset.easeSubmitDocuments = "true";
    const icon = document.createElement("i");
    icon.className = "fa-solid fa-file-arrow-up";
    icon.setAttribute("aria-hidden", "true");
    link.append(icon, document.createTextNode("Submit Documents"));
    quickLinks.prepend(link);
  });

  // Normalize primary navigation across legacy page templates while preserving utility controls.
  const normalizePrimaryNavigation = () => {
    const primaryItems = [
      { label: "Home", href: "index.html" },
      { label: "Services", href: "services.html" },
      { label: "Calculator", href: "finance.html" },
      { label: "About Us", href: "about.html" },
      { label: "Business Updates", href: "updates.html" },
      { label: "Contact Us", href: "contact.html" }
    ];
    const activeByPath = {
      "": "index.html",
      "index.html": "index.html",
      "services.html": "services.html",
      "finance.html": "finance.html",
      "finance and loan.html.html": "finance.html",
      "about.html": "about.html",
      "updates.html": "updates.html",
      "contact.html": "contact.html",
      "consultation-availability.html": "contact.html"
    };
    const canonicalHrefs = new Set(primaryItems.map(item => item.href));
    const currentPath = (() => {
      try {
        return decodeURIComponent(window.location.pathname).split("/").pop().toLowerCase();
      } catch {
        return window.location.pathname.split("/").pop().toLowerCase();
      }
    })();

    document.querySelectorAll(".navbar .nav-links").forEach(list => {
      const previousActive = list.querySelector("a.active[href], a[aria-current='page'][href]");
      const previousActiveHref = previousActive ? previousActive.getAttribute("href") : "";
      let activeHref = activeByPath[currentPath] || "";
      if (!activeHref && canonicalHrefs.has(previousActiveHref)) activeHref = previousActiveHref;

      const submitDocumentsItem = list.querySelector(".ease-submit-documents-item");
      const searchItem = list.querySelector(".ease-nav-search-item");
      const modeToggleItem = list.querySelector("#modeToggle")?.closest("li");
      const utilityItems = [submitDocumentsItem, searchItem, modeToggleItem].filter(Boolean);

      const linkItems = primaryItems.map(item => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = item.href;
        link.textContent = item.label;
        if (item.href === activeHref) {
          link.classList.add("active");
          link.setAttribute("aria-current", "page");
        }
        li.appendChild(link);
        return li;
      });

      list.replaceChildren(...linkItems, ...utilityItems);
      list.dataset.easePrimaryNavigation = "1";
    });
  };

  normalizePrimaryNavigation();
})();


/* Load the privacy-choice notice on every page using the shared navigation controller. */
(() => {
  "use strict";
  if (window.__EASE_PRIVACY_NOTICE_LOADER__) return;
  window.__EASE_PRIVACY_NOTICE_LOADER__ = true;
  if (document.querySelector('script[data-ease-privacy-notice="true"]')) return;
  const script = document.createElement("script");
  script.src = "/ease-privacy-consent.js?build=20261231-privacy-choice-language-v3";
  script.async = true;
  script.dataset.easePrivacyNotice = "true";
  document.head.appendChild(script);
})();


/* From Uiverse.io by JkHuger — accessible site-wide page-load animation. */
(() => {
  "use strict";
  if (window.__EASE_GLOBE_LOADER_INITIALIZED__) return;
  window.__EASE_GLOBE_LOADER_INITIALIZED__ = true;
  const startedAt = performance.now();

  const mountLoader = () => {
    if (!document.body || document.querySelector(".ease-site-loader")) return;
    const loader = document.createElement("div");
    loader.className = "ease-site-loader";
    loader.setAttribute("role", "status");
    loader.setAttribute("aria-label", "Loading Ease Consultancy");
    loader.setAttribute("aria-live", "polite");
    const globeStripes = Array.from({ length: 16 }, () => "<span></span>").join("");
    loader.innerHTML =
      '<div class="section-center"><div class="section-path"><div class="globe"><div class="wrapper">' +
      globeStripes +
      "</div></div></div></div>";
    document.body.appendChild(loader);

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      const elapsed = performance.now() - startedAt;
      window.setTimeout(() => {
        loader.classList.add("is-hidden");
        window.setTimeout(() => loader.remove(), 480);
      }, Math.max(0, 560 - elapsed));
    };

    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish, { once: true });
    window.setTimeout(finish, 7000);
    window.addEventListener("pageshow", event => {
      if (event.persisted && loader.isConnected) loader.remove();
    }, { once: true });
  };

  if (document.body) mountLoader();
  else document.addEventListener("DOMContentLoaded", mountLoader, { once: true });
})();

/* Load the Phase 1 English/Hindi switch after shared navigation is ready. */
(() => {
  "use strict";
  if (window.__EASE_LANGUAGE_SWITCH_LOADER__) return;
  window.__EASE_LANGUAGE_SWITCH_LOADER__ = true;
  const script = document.createElement("script");
  script.src = "/ease-language-switch.js?build=20261231-bilingual-v1";
  script.async = true;
  document.head.appendChild(script);
})();


/* Shared scroll UX: gentle reveal and accessible Back to top control. */
(() => {
  "use strict";
  if (window.__EASE_SCROLL_UX_INITIALIZED__) return;
  window.__EASE_SCROLL_UX_INITIALIZED__ = true;
  const mountScrollUX = () => {
    if (!document.body) return;
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const revealTargets = document.querySelectorAll([
      "main .hero-inner", "main .hero-card", "main .service-card",
      "main .info-card", "main .form-card", "main .ease-faq-item",
      "main .about-detail-card", "main .about-focus-card", "main .story",
      "main .values-card", "main .panel", "main .schedule",
      "main .ease-bottom-quicklinks"
    ].join(","));
    if (!reducedMotion && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries, currentObserver) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          currentObserver.unobserve(entry.target);
        });
      }, { rootMargin: "0px 0px -36px 0px", threshold: 0.08 });
      revealTargets.forEach((element, index) => {
        if (element.closest("[data-ease-no-reveal]")) return;
        element.classList.add("ease-scroll-reveal");
        element.style.setProperty("--ease-reveal-delay", (Math.min(index % 5, 4) * 45) + "ms");
        observer.observe(element);
      });
    }
    if (!document.getElementById("ease-back-to-top")) {
      const button = document.createElement("button");
      button.id = "ease-back-to-top";
      button.className = "ease-back-to-top";
      button.type = "button";
      button.setAttribute("aria-label", "Back to top");
      button.setAttribute("title", "Back to top");
      button.innerHTML = '<i class="fa-solid fa-arrow-up" aria-hidden="true"></i><span>Back to top</span>';
      button.addEventListener("click", () => {
        const noMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: noMotion ? "auto" : "smooth" });
      });
      document.body.appendChild(button);
      const updateVisibility = () => button.classList.toggle("is-visible", window.scrollY > 420);
      window.addEventListener("scroll", updateVisibility, { passive: true });
      updateVisibility();
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountScrollUX, { once: true });
  } else {
    mountScrollUX();
  }
})();
