/* Service-specific preparation guides and contextual enquiry handoff. */
(() => {
  "use strict";
  if (window.__EASE_ENQUIRY_CONTEXT_INITIALIZED__) return;
  window.__EASE_ENQUIRY_CONTEXT_INITIALIZED__ = true;

  const rawPageName = window.location.pathname.split("/").pop() || "index.html";
  let pageName = rawPageName;
  try { pageName = decodeURIComponent(rawPageName); } catch (_) {}
  pageName = pageName.trim();
  const normalizedPage = pageName.toLowerCase();
  const isContactPage = normalizedPage === "contact.html";
  const isBookingPage = normalizedPage === "consultation-availability.html";

  const serviceGuides = {
    "accounting.html": {
      serviceName: "Accounting & Bookkeeping",
      items: [
        "Business constitution and basic details, including PAN or GSTIN where relevant.",
        "Sales and purchase invoices, expense bills, credit notes and debit notes for the period.",
        "Bank statements and details of business bank, cash and loan accounts.",
        "Existing trial balance, ledgers, opening balances and prior financial statements, if available.",
        "Stock, fixed-asset, receivable and payable details where these form part of the work.",
        "Accounting software exports and the reporting frequency you need."
      ],
      related: [{"label":"Cloud Accounting","href":"cloud-accounting.html"},{"label":"Cash Flow Forecasting","href":"cash-flow-forecasting.html"},{"label":"GST Registration & Return Filing","href":"gst-registration-return-filing.html"}]
    },
    "gst services.html": {
      serviceName: "GST Services",
      items: [
        "GSTIN, PAN, legal name, business constitution and principal place of business details.",
        "Sales and purchase registers with tax invoices, debit notes and credit notes for the relevant period.",
        "Previous GSTR-1, GSTR-3B, annual returns and reconciliation records, if already filed.",
        "E-invoice, e-way bill, export/import and reverse-charge details where applicable.",
        "Input tax credit records, vendor details and payment or challan information relevant to the issue.",
        "Any GST notice, portal communication or registration amendment/cancellation details related to the enquiry."
      ],
      related: [{"label":"GST Registration & Return Filing","href":"gst-registration-return-filing.html"},{"label":"GST Audit & Annual Return","href":"gst-audit-annual-return.html"},{"label":"E-Invoice & E-Way Bill","href":"e-invoice-e-way-bill.html"}]
    },
    "income tax services.html": {
      serviceName: "Income Tax & TDS",
      items: [
        "PAN details and the relevant assessment year or financial year.",
        "Form 16 or 16A, AIS, TIS and Form 26AS, where applicable to your income.",
        "Bank interest, other income, capital-gain statements and business/professional records where relevant.",
        "Proof of deductions, exemptions or tax-saving investments you want reviewed.",
        "Previous ITR acknowledgement and computation, plus any tax notice or e-proceeding communication.",
        "TDS payment, challan, deduction and employee/payee details if the enquiry concerns TDS work."
      ],
      related: [{"label":"Income Tax Return Filing","href":"income-tax-return-filing-itr.html"},{"label":"Advance Tax Planning","href":"advance-tax-planning.html"},{"label":"TDS Returns Filing","href":"tds-returns-filing.html"},{"label":"Income Tax Representation","href":"income-tax-representation.html"}]
    },
    "auditing.html": {
      serviceName: "Audit & Assurance",
      items: [
        "Entity constitution, business activity, registration details and the period or audit scope under discussion.",
        "Previous audited financial statements, audit reports and management letters, if available.",
        "Trial balance, general ledger, cash book, vouchers and major supporting invoices.",
        "Bank statements, fixed-asset register, inventory/stock records and reconciliations relevant to the assignment.",
        "Relevant agreements, statutory registers, minutes and compliance records where applicable to the entity.",
        "Any earlier audit observations, notices, inspection findings or reporting deadlines connected with the work."
      ],
      related: [{"label":"Statutory Audit","href":"statutory-audit.html"},{"label":"Tax Audit (Section 44AB)","href":"tax-audit-44ab.html"},{"label":"Internal Audit","href":"internal-audit.html"},{"label":"Stock Audit","href":"stock-audit.html"},{"label":"Process Audit","href":"process-audit.html"},{"label":"Due Diligence","href":"due-diligence.html"}]
    },
    "company services.html": {
      serviceName: "Company / MCA Compliance",
      items: [
        "Proposed business activity and name preferences, if the enquiry concerns a new entity.",
        "Identity and address details of proposed directors, subscribers or designated partners.",
        "Registered-office proof and owner consent, rent/lease or utility records where relevant.",
        "Proposed shareholding, capital or partner-contribution details and basic ownership structure.",
        "DSC/DIN/DPIN and existing MCA master data, if already available.",
        "Previous MCA filings, financial statements, annual-return details or notices for an existing entity."
      ],
      related: [{"label":"Company / LLP Registration","href":"company-llp-registration.html"},{"label":"MCA Filings & Director KYC","href":"mca-filings-director-kyc.html"},{"label":"Closure / Strike-Off","href":"closure-strike-off.html"}]
    },
    "salary slip & payroll services.html": {
      serviceName: "Payroll & Labour Compliance",
      items: [
        "Employee master details and joining, exit, transfer or designation changes for the period.",
        "Approved salary structure, pay components, deductions and applicable employment terms.",
        "Attendance, leave, overtime, loss-of-pay and variable-pay inputs for the payroll period.",
        "Employer PF/ESI registration details and employee UAN/IP information where applicable.",
        "Previous payroll register, payslips, challans and statutory return records, if available.",
        "Salary payment method and any approved reimbursements, advances or other payroll adjustments."
      ],
      related: [{"label":"Payroll Processing","href":"payroll-processing.html"},{"label":"Monthly Salary Slip","href":"monthly-salary-slip.html"},{"label":"Salary Structuring","href":"salary-structuring.html"},{"label":"PF & ESI Registration","href":"pf-esi-registration.html"},{"label":"Form 16 Generation","href":"form-16-generation.html"}]
    },
    "loan-assistance.html": {
      serviceName: "Loan Assistance",
      items: [
        "Borrower profile, constitution details, business activity and the proposed funding purpose.",
        "Promoter/borrower KYC and ownership details, to be shared through an appropriate secure channel.",
        "Available financial statements, income-tax returns and recent bank statements requested for the facility.",
        "Existing loan schedules, repayment obligations and details of borrower contribution.",
        "Project cost estimates, supplier quotations, machinery details or other use-of-funds information where relevant.",
        "Cash-flow projections, CMA information and property/security papers only where the proposed lender or facility requires them."
      ],
      related: [{"label":"CMA Report for Loans","href":"cma-report-for-loans.html"},{"label":"Loan Proposal Documents","href":"loan-proposal-docs.html"},{"label":"Working Capital Monitoring","href":"working-capital-monitoring.html"},{"label":"Credit Rating Support","href":"credit-rating-support.html"}]
    },
    "business startup.html": {
      serviceName: "Startup & Business Advisory",
      items: [
        "A short description of the business idea, product or service and intended customer group.",
        "Promoter background, proposed entity structure and current stage of the business.",
        "Expected revenue, pricing, operating costs and key assumptions behind the business model.",
        "Estimated project cost, promoter contribution, funding requirement and intended use of funds.",
        "Supplier quotations, equipment or operating-cost estimates and market inputs where available.",
        "Existing registrations, financial records or scheme/recognition details, such as DPIIT, only if relevant to the assignment."
      ],
      related: [{"label":"Business Model Setup","href":"business-model-setup.html"},{"label":"Project Reports","href":"project-reports.html"},{"label":"Investor Pitch Deck","href":"investor-pitch-deck.html"},{"label":"DPIIT Registration","href":"dpiit-registration.html"},{"label":"Funding Support","href":"funding-support.html"},{"label":"Feasibility Study","href":"feasibility-study.html"}]
    }
  };

  const guide = serviceGuides[normalizedPage];
  const genericPages = new Set([
    "", "index.html", "services.html", "contact.html", "about.html",
    "career.html", "consultation-availability.html", "privacy-policy.html",
    "terms-and-conditions.html", "terms-disclaimer.html", "thank-you.html",
    "updates.html", "404.html", "owner profile page.html"
  ]);

  const addGuideStyles = () => {
    if (document.getElementById("ease-service-guide-styles")) return;
    const style = document.createElement("style");
    style.id = "ease-service-guide-styles";
    style.textContent = ".service-enquiry-guide{padding:clamp(30px,4.5vw,54px) 24px;background:linear-gradient(180deg,var(--page,#f4efe4),var(--card,#fffaf0))}\n" +
      ".service-guide-inner{max-width:1180px;margin:0 auto}\n" +
      ".service-guide-kicker{display:inline-flex;align-items:center;gap:8px;margin-bottom:11px;padding:7px 11px;border:1px solid rgba(173,135,72,.24);border-radius:999px;background:var(--gold-soft,#f0e5cb);color:var(--gold,#ad8748);font-size:11px;font-weight:800;letter-spacing:1.1px;text-transform:uppercase}\n" +
      ".service-guide-heading{max-width:820px;margin:0 auto 24px}\n" +
      ".service-guide-heading h2{margin:0 0 8px;color:var(--ink,#302c24);font-family:'Playfair Display',Georgia,serif;font-size:clamp(27px,3.7vw,36px);line-height:1.16}\n" +
      ".service-guide-heading p{margin:0;color:var(--muted,#766e60);font-size:14px;line-height:1.75}\n" +
      ".service-guide-layout{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(270px,.75fr);gap:20px;align-items:stretch}\n" +
      ".service-guide-list,.service-guide-next{border:1px solid var(--line,#ded3bf);border-radius:17px;background:var(--card,#fffaf0);box-shadow:0 12px 28px rgba(49,43,31,.055)}\n" +
      ".service-guide-list{padding:24px}\n" +
      ".service-guide-list h3,.service-guide-next h3{margin:0 0 13px;color:var(--ink,#302c24);font-family:'Playfair Display',Georgia,serif;font-size:20px}\n" +
      ".service-guide-list ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px 20px;margin:0;padding:0;list-style:none}\n" +
      ".service-guide-list li{display:grid;grid-template-columns:20px minmax(0,1fr);gap:9px;align-items:start;color:var(--muted,#766e60);font-size:13px;line-height:1.7}\n" +
      ".service-guide-list li span{display:grid;place-items:center;width:19px;height:19px;border:1px solid rgba(173,135,72,.35);border-radius:50%;color:var(--gold,#ad8748);font-size:10px;font-weight:900}\n" +
      ".service-guide-next{display:flex;flex-direction:column;align-items:flex-start;padding:24px;background:var(--gold-soft,#f0e5cb)}\n" +
      ".service-guide-next h3{font-size:21px}\n" +
      ".service-guide-next p{margin:0 0 18px;color:var(--muted,#766e60);font-size:13px;line-height:1.75}\n" +
      ".service-guide-actions{display:grid;gap:9px;width:100%;margin-top:auto}\n" +
      ".service-guide-action{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:11px 14px;border:1px solid var(--gold,#ad8748);border-radius:11px;color:var(--ink,#302c24);font-size:13px;font-weight:800;text-align:center;text-decoration:none;transition:transform .18s ease,box-shadow .18s ease}\n" +
      ".service-guide-action:hover{transform:translateY(-2px);box-shadow:0 8px 17px rgba(49,43,31,.09)}\n" +
      ".service-guide-action--primary{background:var(--forest,#293a30);border-color:var(--forest,#293a30);color:#fff}\n.service-guide-booking{background:var(--card,#fffaf0)}\n" +
      ".service-guide-action:focus-visible{outline:3px solid var(--gold,#ad8748);outline-offset:3px}\n" +
      ".service-guide-note{margin:16px 0 0;padding:13px 16px;border:1px solid var(--line,#ded3bf);border-left:3px solid var(--gold,#ad8748);border-radius:11px;background:var(--card,#fffaf0);color:var(--muted,#766e60);font-size:12px;line-height:1.7}\n" +
      "@media(max-width:820px){.service-guide-layout{grid-template-columns:1fr}.service-guide-next{display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:16px}.service-guide-next h3,.service-guide-next p{grid-column:1}.service-guide-actions{grid-column:2;grid-row:1 / span 2;min-width:205px}}\n" +
      "@media(max-width:620px){.service-enquiry-guide{padding:38px 16px}.service-guide-heading{margin-bottom:19px}.service-guide-list{padding:19px}.service-guide-list ul{grid-template-columns:1fr;gap:12px}.service-guide-next{display:flex;align-items:stretch;padding:20px}.service-guide-actions{min-width:0}.service-guide-heading h2{font-size:29px}}\n" +
      "@media(prefers-reduced-motion:reduce){.service-guide-action{transition:none}.service-guide-action:hover{transform:none}}";
    style.textContent += "\n" +
      ".service-seo-breadcrumb{max-width:1180px;margin:0 auto;padding:12px 24px 0;color:var(--muted,#766e60);font-size:12px;line-height:1.5}\n" +
      ".service-seo-breadcrumb ol{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0;padding:0;list-style:none}\n" +
      ".service-seo-breadcrumb li+li:before{content:'›';margin-right:8px;color:var(--gold,#ad8748)}\n" +
      ".service-seo-breadcrumb a{color:var(--muted,#766e60);text-decoration:none}\n" +
      ".service-seo-breadcrumb a:hover{color:var(--gold,#ad8748);text-decoration:underline}\n" +
      ".service-guide-related{margin-top:20px;padding:21px 23px;border:1px solid var(--line,#ded3bf);border-radius:16px;background:var(--card,#fffaf0);box-shadow:0 9px 24px rgba(49,43,31,.045)}\n" +
      ".service-guide-related h3{margin:0 0 11px;color:var(--ink,#302c24);font-family:'Playfair Display',Georgia,serif;font-size:18px}\n" +
      ".service-guide-related ul{display:flex;flex-wrap:wrap;gap:9px;margin:0;padding:0;list-style:none}\n" +
      ".service-guide-related a{display:inline-flex;align-items:center;gap:7px;padding:9px 13px;border:1px solid var(--line,#ded3bf);border-radius:10px;background:var(--page,#f4efe4);color:var(--ink,#302c24);font-size:13px;font-weight:750;text-decoration:none}\n" +
      ".service-guide-related a:hover{border-color:var(--gold,#ad8748);color:var(--gold,#ad8748)}\n" +
      ".service-guide-related a:focus-visible,.service-seo-breadcrumb a:focus-visible{outline:3px solid var(--gold,#ad8748);outline-offset:3px}\n" +
      "@media(max-width:620px){.service-seo-breadcrumb{padding:10px 16px 0}.service-guide-related{padding:17px}.service-guide-related ul{display:grid;grid-template-columns:1fr;gap:8px}.service-guide-related a{height:100%;align-items:flex-start;line-height:1.45}}\n" +
      "@media(prefers-reduced-motion:reduce){.service-guide-related a{transition:none}}";
    style.textContent += "\n" +
      "html body:not(.dark):not(.theme-midnight):not(.midnight) .service-guide-kicker{color:#76521C !important}\n" +
      ".service-guide-action--primary,.service-guide-action--primary:link,.service-guide-action--primary:visited{color:#fff !important}";
    document.head.appendChild(style);
  };

  if (guide && !document.querySelector(".service-enquiry-guide")) {
    const hero = document.querySelector("main > .hero, .hero");
    if (hero) {
      addGuideStyles();
      const section = document.createElement("section");
      section.className = "service-enquiry-guide";
      section.setAttribute("aria-labelledby", "service-guide-title");
      const inner = document.createElement("div");
      inner.className = "service-guide-inner";

      const breadcrumb = document.createElement("nav");
      breadcrumb.className = "service-seo-breadcrumb";
      breadcrumb.setAttribute("aria-label", "Breadcrumb");
      const breadcrumbList = document.createElement("ol");
      [
        { label: "Home", href: "/" },
        { label: "Services", href: "/services.html" },
        { label: guide.serviceName, current: true }
      ].forEach(item => {
        const li = document.createElement("li");
        if (item.current) {
          const current = document.createElement("span");
          current.setAttribute("aria-current", "page");
          current.textContent = item.label;
          li.appendChild(current);
        } else {
          const link = document.createElement("a");
          link.href = item.href;
          link.textContent = item.label;
          li.appendChild(link);
        }
        breadcrumbList.appendChild(li);
      });
      breadcrumb.appendChild(breadcrumbList);
      hero.insertAdjacentElement("beforebegin", breadcrumb);

      const header = document.createElement("div");
      header.className = "service-guide-heading";
      const kicker = document.createElement("div");
      kicker.className = "service-guide-kicker";
      kicker.textContent = "Before you get in touch";
      const title = document.createElement("h2");
      title.id = "service-guide-title";
      title.textContent = "A few details to keep ready";
      const intro = document.createElement("p");
      intro.textContent = "These are useful starting points for a first discussion about " + guide.serviceName + ". You do not need to collect every item before making an enquiry.";
      header.append(kicker, title, intro);

      const layout = document.createElement("div");
      layout.className = "service-guide-layout";
      const listCard = document.createElement("div");
      listCard.className = "service-guide-list";
      const listTitle = document.createElement("h3");
      listTitle.textContent = "Useful information and records";
      const list = document.createElement("ul");
      guide.items.forEach(item => {
        const li = document.createElement("li");
        const check = document.createElement("span");
        check.setAttribute("aria-hidden", "true");
        check.textContent = "✓";
        const copy = document.createElement("div");
        copy.textContent = item;
        li.append(check, copy);
        list.appendChild(li);
      });
      listCard.append(listTitle, list);

      const next = document.createElement("aside");
      next.className = "service-guide-next";
      const nextTitle = document.createElement("h3");
      nextTitle.textContent = "Want us to review your requirement?";
      const nextCopy = document.createElement("p");
      nextCopy.textContent = "Send a short outline first. We can confirm the exact scope, applicable documents, fees and next steps before you share supporting records.";
      const actions = document.createElement("div");
      actions.className = "service-guide-actions";
      const contact = document.createElement("a");
      contact.className = "service-guide-action service-guide-action--primary service-guide-contact";
      contact.href = "contact.html#contactForm";
      contact.textContent = "Discuss this service";
      const booking = document.createElement("a");
      booking.className = "service-guide-action service-guide-booking";
      booking.href = "consultation-availability.html";
      booking.textContent = "Request a consultation";
      actions.append(contact, booking);
      next.append(nextTitle, nextCopy, actions);

      const note = document.createElement("p");
      note.className = "service-guide-note";
      note.textContent = "This is an indicative checklist, not a mandatory or exhaustive document list. Requirements depend on your facts, service scope and applicable rules. Do not send passwords, OTPs or full account credentials through the public enquiry form.";

      layout.append(listCard, next);

      const relatedNav = document.createElement("nav");
      relatedNav.className = "service-guide-related";
      relatedNav.setAttribute("aria-label", "Related services");
      const relatedTitle = document.createElement("h3");
      relatedTitle.textContent = "Related services";
      const relatedList = document.createElement("ul");
      (guide.related || []).forEach(item => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = item.href;
        link.textContent = item.label;
        li.appendChild(link);
        relatedList.appendChild(li);
      });
      relatedNav.append(relatedTitle, relatedList);

      inner.append(header, layout, relatedNav, note);
      section.appendChild(inner);
      hero.insertAdjacentElement("afterend", section);
    }
  }

  if (!isContactPage && !isBookingPage) {
    let serviceName = guide ? guide.serviceName : "";
    if (!serviceName && !genericPages.has(normalizedPage)) {
      const heading = document.querySelector("main h1, h1");
      serviceName = (heading?.textContent || document.title.split("|")[0] || "")
        .replace(/\s+/g, " ").trim().slice(0, 100);
      if (/^(home|services|contact us|about us|privacy policy|terms and conditions)$/i.test(serviceName)) serviceName = "";
    }
    document.querySelectorAll('a[href]').forEach(link => {
      try {
        const target = new URL(link.getAttribute("href"), window.location.href);
        if (target.origin !== window.location.origin) return;
        if (!/\/(?:contact|consultation-availability)\.html$/i.test(target.pathname)) return;
        if (serviceName) target.searchParams.set("service", serviceName);
        target.searchParams.set("from", pageName);
        link.setAttribute("href", target.pathname + target.search + target.hash);
      } catch (_) {}
    });
    return;
  }

  const form = document.getElementById(isBookingPage ? "bookingForm" : "contactForm");
  if (!form) return;
  const params = new URLSearchParams(window.location.search);
  const serviceName = (params.get("service") || "").replace(/\s+/g, " ").trim().slice(0, 100);
  const serviceField = form.querySelector(isBookingPage ? '[name="consultation_topic"]' : '[name="service_interest"]');
  if (serviceName && serviceField) {
    let option = [...serviceField.options].find(item => item.value.toLowerCase() === serviceName.toLowerCase());
    if (!option) {
      option = document.createElement("option");
      option.value = serviceName;
      option.textContent = serviceName;
      serviceField.appendChild(option);
    }
    serviceField.value = option.value;
    const subject = form.querySelector('[name="_subject"]');
    if (subject) subject.value = (isBookingPage ? "Consultation request" : "Website enquiry") + " – " + serviceName + " – Ease Consultancy";
  }
  const rawSource = params.get("from") || "";
  const sourcePage = rawSource.split(/[?#]/)[0].replace(/^\/+/, "").replace(/[^a-zA-Z0-9 _./-]/g, "").slice(0, 120);
  const sourceField = form.querySelector('[name="source_page"]');
  if (sourceField) sourceField.value = sourcePage || "direct";
  const nextField = form.querySelector('[name="_next"]');
  if (nextField) {
    const nextUrl = new URL("/thank-you.html", window.location.origin);
    nextUrl.searchParams.set("type", isBookingPage ? "consultation" : "contact");
    if (serviceName) nextUrl.searchParams.set("service", serviceName);
    if (sourcePage) nextUrl.searchParams.set("from", sourcePage);
    nextField.value = nextUrl.toString();
  }
})();
