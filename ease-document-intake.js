/* Ease Consultancy — service document checklists and multi-file intake.
 * Official portal links are references; the applicable checklist depends on the
 * applicant, service scope, state, entity type and current portal instructions.
 */
(() => {
  "use strict";
  if (window.__EASE_DOCUMENT_INTAKE__) return;
  window.__EASE_DOCUMENT_INTAKE__ = true;

  const ENDPOINT = "https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/documents/upload";
  const TURNSTILE_SITE_KEY = "0x4AAAAAAGu0k5u55lKGpDYg";
  const MAX_FILES = 8;
  const MAX_FILE_BYTES = 8 * 1024 * 1024;
  const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
  const ACCEPTED_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png", "docx", "xlsx", "csv"]);
  const ACCEPT = ".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.csv";

  const official = {
    gst: [
      { label: "GST Portal — Registration document checklist (PDF)", url: "https://tutorial.gst.gov.in/cbt/registration/gstregistration/course/story_content/external_files/GST_Registration_Document_Checklist.pdf" },
      { label: "GST Portal — Apply for registration (official user guide)", url: "https://tutorial.gst.gov.in/userguide/registration/Apply_for_Registration_Normal_Taxpayer.htm" }
    ],
    income: [
      { label: "Income Tax Department — Documents to refer to when filing ITR", url: "https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/file-itr-1-sahaj-online" },
      { label: "Income Tax Department — Form 15CA / 15CB FAQs", url: "https://www.incometax.gov.in/iec/foportal/help/statutory-forms/popular-forms/form-15ca-faq" },
      { label: "Income Tax Department — Form 15CB user manual", url: "https://www.incometax.gov.in/iec/foportal/help/statutory-forms/popular-form/form15cb-um" }
    ],
    mca: [
      { label: "MCA — SPICe+ and linked incorporation filing FAQs", url: "https://www.mca.gov.in/content/mca/global/en/help-faq/faqs/company-services/incorporation/spiceplus-linked-filings.html" }
    ],
    fssai: [
      { label: "FoSCoS — Official FSSAI document requirements", url: "https://foscos.fssai.gov.in/home-document" },
      { label: "FoSCoS — Documents for State Licence", url: "https://foscos.fssai.gov.in/document-required/SL" }
    ],
    udyam: [
      { label: "Udyam Registration Portal — Important information", url: "https://udyamregistration.gov.in/Important.aspx" }
    ],
    iec: [
      { label: "DGFT — Handbook of Procedures, paragraph 2.08 (IEC application)", url: "https://content.dgft.gov.in/Website/HBP%20Chapter%202%20.pdf" },
      { label: "DGFT — IEC profile-management FAQs", url: "https://content.dgft.gov.in/Website/DGFT%20FAQs%20-%20Profile%20Management%20%28IEC%29%20v3.0.pdf" }
    ],
    startup: [
      { label: "Startup India — DPIIT recognition application", url: "https://www.startupindia.gov.in/content/sih/en/recognition-page.html" }
    ],
    trademark: [
      { label: "IP India — Trade Mark filing process", url: "https://ipindia.gov.in/application-workflow/trademark-filing-process" }
    ],
    epfo: [
      { label: "EPFO — Online registration of establishments and document checklist (PDF)", url: "https://epfindia.gov.in/site_docs/PDFs/OLRE_PDFs/OLRE_withDSC.pdf" }
    ]
  };

  const profiles = {
    gst: {
      title: "GST documents",
      intro: "For GST registration, the official portal lists proof of business constitution, stakeholder photographs, authorised-signatory proof and evidence of the principal/additional place of business. For return or notice work, share the relevant GST records instead.",
      docs: [
        "PAN of the business / proprietor and details of the legal name and constitution.",
        "Proof of constitution, as applicable: Partnership Deed, Certificate of Incorporation, Trust Deed or other registration certificate.",
        "Photograph of the stakeholder and authorised signatory, where required by the application.",
        "Authorisation Letter or Board / Managing Committee Resolution for the authorised signatory, where applicable.",
        "Principal place proof: latest Property Tax Receipt, Municipal Khata copy, Electricity Bill, valid Rent / Lease Agreement or Consent Letter.",
        "For rented premises, supporting ownership proof of the lessor; for additional places, corresponding address proof.",
        "For existing GST work: GSTIN, GSTR-1 / GSTR-3B, sales and purchase registers, ITC records, e-invoice / e-way bill data and notices, as relevant."
      ],
      note: "GST portal upload rules can be more restrictive than this enquiry uploader. For example, its registration guide specifies file and document limits for certain address proofs. This website upload is only for preliminary review, not a GST portal filing.",
      sources: official.gst
    },
    income: {
      title: "Income-tax and TDS documents",
      intro: "The Income Tax Department recommends reviewing supporting records before filing. The exact documents depend on income sources, deductions, transaction type and the assessment year.",
      docs: [
        "PAN and the relevant Financial Year / Assessment Year.",
        "Form 16 / 16A, AIS, TIS and Form 26AS, as applicable.",
        "Bank statements or passbook, interest certificates and details of other income.",
        "Receipts / proofs for deductions, exemptions and tax-saving investments being claimed.",
        "Previous ITR acknowledgement, computation and any tax notice, assessment order or e-proceeding communication.",
        "Capital-gain statement, broker contract notes, property purchase / sale papers or other transaction records, where relevant.",
        "For TDS work: deductor / deductee details, challans, TDS ledger, salary or payment registers and prior returns."
      ],
      note: "The Income Tax Department states that supporting documents are used to prepare/refer to while filing and are not attached to the ITR itself. The files you send here are for our review only.",
      sources: official.income
    },
    remit: {
      title: "Form 15CA / 15CB documents",
      intro: "The official Form 15CB process is transaction-specific. We need the remittance facts and supporting contract / tax records to determine the applicable part and whether a CA certificate is required.",
      docs: [
        "Remitter and remittee legal names, addresses, PAN / tax identification details and country of residence, as applicable.",
        "Invoice, agreement, engagement letter or other document explaining the payment and its purpose.",
        "Remittance amount, currency, proposed payment date, bank instructions and purpose / nature of remittance.",
        "Tax computation and withholding details, including applicable section and rate analysis.",
        "Tax Residency Certificate, no-permanent-establishment declaration or other treaty support, if a DTAA position is being considered.",
        "Any Assessing Officer order / certificate under sections 195(2), 195(3) or 197, and earlier 15CA / 15CB acknowledgements, if applicable."
      ],
      note: "Form 15CB is not mandatory for every foreign remittance. The Income Tax Department's FAQs explain when the certificate is required. Do not upload bank passwords, OTPs or payment credentials.",
      sources: official.income
    },
    mca: {
      title: "Company / LLP and MCA documents",
      intro: "MCA's SPICe+ guidance lists incorporation attachments. Requirements change with entity type, subscriber/director profile, registered-office arrangement and linked registrations.",
      docs: [
        "Identity and residential address proof of proposed subscribers, first directors and authorised persons, as applicable.",
        "PAN details of individual subscribers / directors and existing DIN / DPIN, if already allotted.",
        "Memorandum of Association (MOA) and Articles of Association (AOA), where applicable.",
        "Registered-office proof and a recent utility bill; the MCA FAQ refers to utility bills not older than two months.",
        "Owner's NOC, conveyance / lease deed or Rent Agreement and rent receipts, as applicable to the premises.",
        "Authorisation / Board Resolution and other declarations or consent forms applicable to the proposed entity.",
        "For existing entities: CIN / LLPIN, master data, previous MCA filings, financial statements, resolutions and notices relevant to the work."
      ],
      note: "The MCA checklist differs between Company, LLP, OPC, Section 8 and other filing types. The official MCA filing instructions and the form's current attachment rules prevail.",
      sources: official.mca
    },
    fssai: {
      title: "FSSAI licence / registration documents",
      intro: "FoSCoS publishes business-kind and licence-category-specific document lists. The list below reflects common State Licence items; manufacturing, import, export and special categories can require additional records.",
      docs: [
        "Form B, duly completed and signed, for a State Licence application.",
        "Government-issued photo ID and address proof of the Proprietor / Partner / Director / Authorised Signatory.",
        "List of Directors / Partners / Proprietor / Executive Members with address and contact details, where applicable.",
        "Blueprint / layout plan of the processing unit with dimensions and area allocation, for applicable manufacturing / processing units.",
        "List of equipment and machinery with number, installed capacity and horsepower, for applicable manufacturing / processing units.",
        "List of food categories intended to be manufactured; add category-specific supporting certificates / NOCs only where FoSCoS asks for them."
      ],
      note: "Select the correct Kind of Business and licence type on FoSCoS before relying on a checklist. State-specific and activity-specific requirements may apply.",
      sources: official.fssai
    },
    udyam: {
      title: "Udyam / MSME information",
      intro: "Important: the official Udyam portal says no documents or proof need to be uploaded for MSME registration. The registration is based on self-declaration and linked government data.",
      docs: [
        "Aadhaar number of the proprietor / managing partner / Karta, as applicable — enter it only on the official Udyam portal.",
        "PAN and GSTIN details, where applicable to the entity.",
        "Business name, address, bank and activity details to complete the official declaration.",
        "Existing Udyam Registration Number / certificate only if you need assistance with an update or correction."
      ],
      note: "Do not upload Aadhaar or other identity documents here just to apply for Udyam. This upload is optional and only for an existing document you want us to review. Never share an Aadhaar OTP.",
      sources: official.udyam
    },
    iec: {
      title: "Import Export Code (IEC) documents",
      intro: "DGFT's IEC procedure identifies two key uploads, subject to validation and exemptions shown in the online application.",
      docs: [
        "Address proof of the applicant entity — for example, Sale Deed, Rent Agreement, Lease Deed, Electricity Bill, telephone / post-paid mobile bill or another DGFT-accepted proof.",
        "Cancelled cheque bearing the entity's pre-printed name OR the prescribed Bank Certificate.",
        "If address proof is not in the applicant firm's name, the DGFT FAQ specifies an owner's NOC together with the address proof in a single PDF.",
        "Firm PAN and entity details to complete the online IEC profile and application."
      ],
      note: "DGFT may validate information through linked government, department and bank records. Follow the live DGFT portal prompts if they differ from this indicative list.",
      sources: official.iec
    },
    startup: {
      title: "Startup India / DPIIT recognition documents",
      intro: "The Startup India recognition application asks for incorporation / registration evidence and supporting material about the business and product.",
      docs: [
        "Certificate of Incorporation issued by MCA OR registration certificate issued by the Registrar of Firms, as applicable.",
        "Authorisation Letter on the entity's letterhead.",
        "Website link, product / service description, pitch deck, video, patent details or other supporting evidence, where relevant.",
        "Proof of concept / prototype material for the applicable startup stage.",
        "Entity and promoter details needed to complete the eligibility and self-certification sections."
      ],
      note: "Use the current Startup India recognition form for the accepted file formats, size limits and eligibility declarations.",
      sources: official.startup
    },
    trademark: {
      title: "Trademark application documents",
      intro: "IP India's filing guide identifies the information and documents to prepare; the precise attachments depend on the mark, applicant category and whether the mark is already in use.",
      docs: [
        "Applicant name, legal status, address and contact details.",
        "Clear representation of the trademark / logo, if filing a device or logo mark.",
        "Description of goods / services and the relevant Nice Classification class(es).",
        "User affidavit and supporting proof of use, if the mark is claimed to have been used before filing.",
        "Power of Attorney / authorisation, where filing through an agent or representative.",
        "Startup / MSME registration proof, if claiming an eligible applicant category or fee concession."
      ],
      note: "The applicant category, mark type, class selection and claimed user date affect the filing. Check the current IP India e-filing instructions before finalising attachments.",
      sources: official.trademark
    },
    epfo: {
      title: "EPFO employer registration documents",
      intro: "EPFO's OLRE employer-registration instructions include a checklist of documents to keep ready for establishment registration.",
      docs: [
        "Scanned PAN of the establishment.",
        "Address proof(s) of the establishment.",
        "Date of set-up and supporting proof for that date.",
        "Details of licences available for the establishment and one licence proof, where required by the portal.",
        "Factory licence and manager / trial-production details, only for applicable factories.",
        "DSC details and authorised employer / signatory information needed for online submission."
      ],
      note: "This is the EPFO establishment-registration checklist, not a universal employee onboarding or monthly payroll checklist. Applicability depends on establishment coverage and portal validation.",
      sources: official.epfo
    },
    payroll: {
      title: "Payroll and labour-compliance records",
      intro: "There is no single all-India upload checklist for every payroll assignment. Keep the following operational records ready; PF / ESI requirements depend on applicability and the relevant employer portal.",
      docs: [
        "Employee master with joining / exit dates, role, location and statutory identifiers where applicable.",
        "Approved salary structure, pay components, deductions, reimbursements and employment terms.",
        "Monthly attendance, leave, overtime, incentives and loss-of-pay inputs.",
        "Previous payroll register, payslips, salary payment proof and payroll reconciliation.",
        "PF / ESI establishment registrations, employee UAN / IP details and prior challans / returns, where applicable."
      ],
      note: "Do not upload full bank credentials, passwords or OTPs. We will confirm which employee records are necessary for the requested work.",
      sources: []
    },
    finance: {
      title: "Loan / finance and CMA documents",
      intro: "There is no single regulator-issued document list for every loan. Banks and NBFCs set their own checklist based on product, borrower profile, ticket size, collateral and credit policy.",
      docs: [
        "Borrower / entity profile, constitution proof, PAN and GST registration, where applicable.",
        "Promoter / guarantor KYC and ownership details — share sensitive identity records only after the team confirms the required channel.",
        "Latest 2–3 years' financial statements, audit reports and Income Tax Returns, where available.",
        "Recent bank statements, GST returns, sales / purchase information and debtor / creditor ageing.",
        "Existing loan sanction letters, repayment schedules, outstanding statements and details of other obligations.",
        "Project report, CMA data, projected cash flows, project-cost estimates, supplier quotations and property / collateral papers, only where relevant to the facility."
      ],
      note: "The proposed lender's current checklist is final. An enquiry upload does not constitute a loan application, approval or commitment by any lender.",
      sources: []
    },
    audit: {
      title: "Audit and assurance records",
      intro: "Audit evidence is engagement-specific; there is no single official public upload checklist that applies to every statutory, internal, tax, stock or special audit.",
      docs: [
        "Entity constitution, registration details, business activity and audit period / scope.",
        "Trial balance, general ledger, cash book, journal entries and chart of accounts.",
        "Previous financial statements, audit reports, management letters and prior-year schedules.",
        "Bank statements, bank reconciliations, loan statements and confirmations, where relevant.",
        "Sales / purchase invoices, expense vouchers, agreements and major supporting documents.",
        "Fixed-asset register, inventory / stock records, payroll records and statutory returns relevant to the engagement."
      ],
      note: "The final audit request list will be issued after the scope, materiality and applicable reporting framework are confirmed. Upload only records requested for the initial review.",
      sources: []
    },
    accounting: {
      title: "Accounting and bookkeeping records",
      intro: "Accounting assignments do not have one statutory document checklist. The records depend on the accounting period, business model and reporting scope.",
      docs: [
        "Business constitution details, PAN, GSTIN and relevant registration particulars.",
        "Sales / purchase invoices, credit notes, debit notes and expense bills for the period.",
        "Bank statements, cash records, loan statements and reconciliations.",
        "Existing trial balance, ledgers, opening balances and prior financial statements.",
        "Stock, fixed-asset, receivable and payable schedules, where maintained.",
        "Accounting software exports, payroll summaries and the reporting frequency required."
      ],
      note: "Please share records for the period under review. Do not send accounting-system passwords or remote-access credentials.",
      sources: []
    },
    certificate: {
      title: "Certificate and valuation supporting records",
      intro: "Net-worth, turnover, capital-gain, fund-utilisation and valuation work depends on the certificate purpose, valuation date, authority format and applicable reporting standard. No single document list applies to all certificates.",
      docs: [
        "Name of the person / entity and the exact certificate or valuation purpose.",
        "Relevant Financial Year, reporting period, valuation date and the authority / recipient's prescribed format.",
        "Audited financial statements, trial balance, ledgers and Income Tax Returns for the relevant period.",
        "Bank statements, asset / liability schedules and supporting ownership or title documents, where relevant.",
        "Loan statements, shareholding / capital details, invoices, utilisation evidence or transaction records as relevant to the certificate.",
        "Any prescribed format, authority letter, previous certificate or clarification / notice."
      ],
      note: "We will confirm the evidence and format after identifying the issuing authority and purpose. Do not upload original title deeds or sensitive ID documents unless specifically requested.",
      sources: []
    },
    general: {
      title: "Records to help us understand your requirement",
      intro: "This professional service does not have one universal government document checklist. These are typical starting records only; the exact list will be confirmed after we understand your case.",
      docs: [
        "Brief description of the service required, intended outcome and relevant dates / period.",
        "Business / individual profile and applicable registration details.",
        "Relevant existing reports, certificates, agreements, statements or records connected with the request.",
        "Previous correspondence, notices, orders or observations, if the service relates to a compliance issue.",
        "Supporting invoices, quotations, project estimates or financial records, if relevant."
      ],
      note: "Please do not send originals, passwords, OTPs or unnecessary sensitive documents at the enquiry stage. Our team will confirm the exact documents and suitable channel.",
      sources: []
    }
  };

  const pageProfiles = {
    "gst": "gst",
    "income": "income",
    "remit": "remit",
    "company": "mca",
    "fssai": "fssai",
    "udyam": "udyam",
    "iec": "iec",
    "startup": "startup",
    "trademark": "trademark",
    "epfo": "epfo",
    "payroll": "payroll",
    "finance": "finance",
    "audit": "audit",
    "accounting": "accounting",
    "certificate": "certificate",
    "general": "general"
  };

  function profileFor(path) {
    if (/udyam|msme/.test(path)) return profiles.udyam;
    if (/fssai/.test(path)) return profiles.fssai;
    if (/iec-code/.test(path)) return profiles.iec;
    if (/dpiit|startup/.test(path)) return profiles.startup;
    if (/trademark/.test(path)) return profiles.trademark;
    if (/15ca|15cb/.test(path)) return profiles.remit;
    if (/gst|e-invoice|e-way/.test(path)) return profiles.gst;
    if (/company|llp|mca/.test(path)) return profiles.mca;
    if (/pf-esi|epfo/.test(path)) return profiles.epfo;
    if (/payroll|salary|payslip|form-16/.test(path)) return profiles.payroll;
    if (/income-tax|advance-tax|capital-gain|tds|faceless|tax-audit|appeal|scrutiny|equalisation|pan-tan|legacy-tax/.test(path)) return profiles.income;
    if (/loan|cma|credit-rating|funding|working-capital|project-report|feasibility|finance/.test(path)) return profiles.finance;
    if (/audit|due-diligence|forensic/.test(path)) return profiles.audit;
    if (/accounting|tally|cloud-accounting|erp-crm|cash-flow|e-invoicing/.test(path)) return profiles.accounting;
    if (/valuation|net-worth|turnover-certificate|fund-utilization|certificate|embassy|dsc/.test(path)) return profiles.certificate;
    return profiles.general;
  }

  const pageName = (() => {
    let value = location.pathname.split("/").pop() || "index.html";
    try { value = decodeURIComponent(value); } catch (_) {}
    return value.toLowerCase();
  })();
  const isHome = pageName === "" || pageName === "index.html";
  const servicePages = new Set([
    "index.html", "services.html", "15cb-certificate.html", "accounting.html", "auditing.html",
    "business startup.html", "certifications.html", "company services.html",
    "extra advisory services.html", "finance and loan.html.html", "gst services.html",
    "income tax services.html", "other tax services.html", "representation litigation.html",
    "salary slip & payroll services.html", "advance-tax-planning.html", "appeal-filing.html",
    "business-model-setup.html", "business-valuation.html", "capital-gain-certificate.html",
    "cash-flow-forecasting.html", "closure-strike-off.html", "cloud-accounting.html",
    "cma-report-for-loans.html", "company-llp-registration.html", "company-llp-services.html",
    "concurrent-audit.html", "credit-rating-support.html", "digital-signature-dsc.html",
    "dpiit-registration.html", "dsc-for-itr.html", "due-diligence.html",
    "e-invoice-e-way-bill.html", "e-invoicing-setup.html", "embassy-immigration-certification.html",
    "equalisation-levy.html", "erp-crm-integration.html", "faceless-assessment.html",
    "feasibility-study.html", "fema-it-companies-act-reports.html", "finance.html",
    "forensic-audit.html", "form-16-generation.html", "franchise-model-advisory.html",
    "fssai-license.html", "fund-utilization-certificate.html", "funding-support.html",
    "gst-audit-annual-return.html", "gst-audit.html", "gst-registration-return-filing.html",
    "gst-representation.html", "gst-services.html", "iec-code.html",
    "income-tax-representation.html", "income-tax-return-filing-itr.html",
    "intangible-asset-valuation.html", "internal-audit.html", "investor-pitch-deck.html",
    "it-scrutiny-replies.html", "legacy-tax-support.html", "loan-assistance.html",
    "loan-proposal-docs.html", "loan-restructuring.html", "mca-filings-director-kyc.html",
    "monthly-salary-slip.html", "msme-udyam.html", "net-worth-certificate.html",
    "pan-tan-services.html", "payroll-payslip-processing.html", "payroll-processing.html",
    "pf-esi-registration.html", "process-audit.html", "professional-tax-compliance-review.html",
    "professional-tax-pt.html", "project-reports.html", "pt-challan-filing.html",
    "salary-structuring.html", "shop-act-registration.html", "small services.html",
    "startup-share-valuation.html", "statutory-audit.html", "statutory-compliance.html",
    "stock-audit.html", "strategic-advisory-business-continuity.html",
    "succession-planning.html", "tally services.html", "tally-accounting-setup.html",
    "tax-audit-44ab.html", "tds-returns-filing.html", "turnover-certificate.html",
    "valuation.html", "wealth-estate-planning.html", "working-capital-monitoring.html"
  ]);
  if (!isHome && !servicePages.has(pageName)) return;

  const pageTitle = () => {
    const heading = document.querySelector("main h1, .hero h1, h1");
    const value = (heading && heading.textContent || document.title.split("|")[0] || "Service enquiry")
      .replace(/\s+/g, " ").trim().slice(0, 120);
    return value || "Service enquiry";
  };

  function addStyles() {
    if (document.getElementById("ease-document-intake-styles")) return;
    const style = document.createElement("style");
    style.id = "ease-document-intake-styles";
    style.textContent = [
      ".ease-document-intake{padding:clamp(30px,4vw,52px) 22px;background:var(--page,#f6f8fb);color:var(--ink,#17202a);scroll-margin-top:96px}",
      ".ease-document-intake *{box-sizing:border-box}",
      ".ease-doc-inner{max-width:1180px;margin:0 auto}",
      ".ease-doc-header{max-width:800px;margin:0 0 21px}",
      ".ease-doc-kicker{display:inline-flex;align-items:center;gap:8px;margin-bottom:9px;color:var(--gold,#c89b3c);font-size:11px;font-weight:800;letter-spacing:1.1px;text-transform:uppercase}",
      ".ease-doc-header h2{margin:0 0 9px;color:var(--ink,#17202a);font-size:clamp(26px,3.3vw,36px);line-height:1.16}",
      ".ease-doc-header p{margin:0;color:var(--muted,#64748b);font-size:14px;line-height:1.7}",
      ".ease-doc-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(320px,.9fr);gap:18px;align-items:start}",
      ".ease-doc-checklist,.ease-doc-form-card{min-width:0;padding:22px;border:1px solid var(--line,#e5eaf0);border-radius:18px;background:var(--card,#fff);box-shadow:0 12px 28px rgba(17,34,51,.06)}",
      ".ease-doc-checklist h3,.ease-doc-form-card h3{margin:0 0 14px;color:var(--ink,#17202a);font-size:19px;line-height:1.3}",
      ".ease-doc-list{display:grid;gap:11px;margin:0;padding:0;list-style:none}",
      ".ease-doc-list li{display:grid;grid-template-columns:20px minmax(0,1fr);gap:9px;color:var(--muted,#64748b);font-size:13px;line-height:1.6}",
      ".ease-doc-check{display:grid;place-items:center;width:19px;height:19px;border-radius:50%;background:var(--blue-light,#eaf5ff);color:var(--blue,#1769aa);font-size:11px;font-weight:900}",
      ".ease-doc-note{margin:16px 0 0;padding:12px 14px;border-left:3px solid var(--gold,#c89b3c);border-radius:8px;background:var(--gold-soft,#f6ecd6);color:var(--ink,#17202a);font-size:12px;line-height:1.65}",
      ".ease-doc-sources{margin-top:17px;padding-top:15px;border-top:1px solid var(--line,#e5eaf0)}",
      ".ease-doc-sources strong{display:block;margin-bottom:8px;color:var(--ink,#17202a);font-size:12px}",
      ".ease-doc-source-links{display:flex;flex-wrap:wrap;gap:8px}",
      ".ease-doc-source-links a{display:inline-flex;align-items:center;padding:8px 10px;border:1px solid var(--line,#e5eaf0);border-radius:9px;color:var(--blue,#1769aa);font-size:11px;font-weight:700;line-height:1.4;text-decoration:none}",
      ".ease-doc-source-links a:hover{text-decoration:underline}",
      ".ease-doc-form-card p{margin:0 0 14px;color:var(--muted,#64748b);font-size:12px;line-height:1.6}",
      ".ease-doc-fields{display:grid;grid-template-columns:1fr 1fr;gap:12px}",
      ".ease-doc-field{display:grid;gap:6px;min-width:0;margin-bottom:12px}",
      ".ease-doc-field--full{grid-column:1/-1}",
      ".ease-doc-field label{color:var(--ink,#17202a);font-size:12px;font-weight:700}",
      ".ease-doc-field input,.ease-doc-field select,.ease-doc-field textarea{width:100%;min-width:0;min-height:43px;padding:10px 11px;border:1px solid var(--line,#d6dee8);border-radius:9px;background:var(--card,#fff);color:var(--ink,#17202a);font:inherit;font-size:13px}",
      ".ease-doc-field textarea{min-height:76px;resize:vertical}",
      ".ease-doc-field input[type=file]{min-height:48px;padding:9px}",
      ".ease-doc-field input:focus-visible,.ease-doc-field select:focus-visible,.ease-doc-field textarea:focus-visible{outline:3px solid var(--gold,#c89b3c);outline-offset:2px}",
      ".ease-doc-file-summary{margin:5px 0 0;color:var(--muted,#64748b);font-size:11px;line-height:1.55;overflow-wrap:anywhere}",
      ".ease-doc-consent{display:flex;align-items:flex-start;gap:9px;margin:5px 0 13px;color:var(--muted,#64748b);font-size:11px;line-height:1.55}",
      ".ease-doc-consent input{width:17px;height:17px;margin:1px 0 0;flex:0 0 auto;accent-color:var(--blue,#1769aa)}",
      ".ease-doc-submit{display:inline-flex;justify-content:center;align-items:center;gap:8px;width:100%;min-height:46px;padding:12px 17px;border:0;border-radius:10px;background:var(--forest,#123b60);color:#fff;font-size:13px;font-weight:800;cursor:pointer}",
      ".ease-doc-submit:hover{filter:brightness(1.08)}.ease-doc-submit:focus-visible{outline:3px solid var(--gold,#c89b3c);outline-offset:3px}",
      ".ease-doc-privacy{margin:12px 0 0!important;font-size:11px!important}",
      ".ease-doc-privacy a{color:var(--blue,#1769aa);font-weight:700}",
      ".ease-doc-quick-link{display:inline-flex!important;align-items:center;justify-content:center;min-height:42px;padding:10px 15px;border:1px solid var(--gold,#c89b3c)!important;border-radius:9px;color:var(--ink,#17202a)!important;text-decoration:none!important;font-weight:800!important}",
      ".ease-doc-quick-link:hover{background:var(--gold-soft,#f6ecd6)}",
      "@media(max-width:820px){.ease-doc-grid{grid-template-columns:1fr}}",
      "@media(max-width:580px){.ease-document-intake{padding:30px 15px}.ease-doc-checklist,.ease-doc-form-card{padding:17px}.ease-doc-fields{grid-template-columns:1fr}.ease-doc-field--full{grid-column:auto}.ease-doc-header h2{font-size:28px}}",
      "body.dark .ease-doc-checklist,body.dark .ease-doc-form-card{box-shadow:none}",
      "@media(prefers-reduced-motion:reduce){.ease-doc-quick-link{transition:none}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    return new Promise((resolve, reject) => {
      let script = document.querySelector("script[data-ease-turnstile]");
      const loaded = () => window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile unavailable"));
      if (window.turnstile) { resolve(window.turnstile); return; }
      if (!script) {
        script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.dataset.easeTurnstile = "true";
        script.addEventListener("load", loaded, { once: true });
        script.addEventListener("error", reject, { once: true });
        document.head.appendChild(script);
      } else {
        script.addEventListener("load", loaded, { once: true });
        script.addEventListener("error", reject, { once: true });
        if (window.turnstile) loaded();
      }
    });
  }

  function make(tag, className, textValue) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (textValue !== undefined) node.textContent = textValue;
    return node;
  }

  function makeSources(container, sources) {
    if (!sources || !sources.length) return;
    const wrap = make("div", "ease-doc-sources");
    wrap.appendChild(make("strong", "", "Official portal references"));
    const links = make("div", "ease-doc-source-links");
    sources.forEach(item => {
      const a = make("a", "", item.label);
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      links.appendChild(a);
    });
    wrap.appendChild(links);
    container.appendChild(wrap);
  }

  function createField(labelText, name, type, required, placeholder, full) {
    const wrap = make("div", "ease-doc-field" + (full ? " ease-doc-field--full" : ""));
    const id = "ease-doc-" + name.replace(/[^a-z0-9-]/gi, "-");
    const label = make("label", "", labelText);
    label.htmlFor = id;
    let input;
    if (type === "textarea") {
      input = document.createElement("textarea");
      input.rows = 3;
    } else {
      input = document.createElement("input");
      input.type = type;
    }
    input.id = id;
    input.name = name;
    if (required) input.required = true;
    if (placeholder) input.placeholder = placeholder;
    if (type === "email") input.autocomplete = "email";
    if (name === "full_name") input.autocomplete = "name";
    if (name === "phone") input.autocomplete = "tel";
    wrap.append(label, input);
    return { wrap, input };
  }

  function renderList(list, items) {
    list.replaceChildren();
    items.forEach(value => {
      const li = make("li");
      li.appendChild(make("span", "ease-doc-check", "✓"));
      li.appendChild(make("span", "", value));
      list.appendChild(li);
    });
  }

  function buildSection(home) {
    const serviceName = home ? "" : pageTitle();
    const initialProfile = home ? profiles.general : profileFor(pageName);
    const section = make("section", "ease-document-intake");
    section.id = "ease-document-intake";
    section.setAttribute("aria-labelledby", "ease-doc-title");
    const inner = make("div", "ease-doc-inner");
    const header = make("header", "ease-doc-header");
    header.appendChild(make("div", "ease-doc-kicker", "Ease Consultancy · Document submission"));
    const title = make("h2", "", home ? "Quick submit your documents" : "Documents to prepare for " + serviceName);
    title.id = "ease-doc-title";
    header.appendChild(title);
    header.appendChild(make("p", "ease-doc-intro", home
      ? "Choose your service to see the relevant document checklist, then send multiple supporting files for an initial review."
      : "Review the document names and official portal references below. You can attach multiple supporting files for an initial review."));
    inner.appendChild(header);

    const grid = make("div", "ease-doc-grid");
    const checklist = make("section", "ease-doc-checklist");
    checklist.setAttribute("aria-labelledby", "ease-doc-checklist-title");
    const checklistTitle = make("h3", "", initialProfile.title);
    checklistTitle.id = "ease-doc-checklist-title";
    const list = make("ul", "ease-doc-list");
    renderList(list, initialProfile.docs);
    checklist.append(checklistTitle, list);
    const note = make("p", "ease-doc-note", initialProfile.note);
    checklist.appendChild(note);
    const sourceBox = make("div");
    makeSources(sourceBox, initialProfile.sources);
    if (!initialProfile.sources.length) {
      sourceBox.appendChild(make("p", "ease-doc-note", "No single official checklist applies to this advisory assignment. These are typical records for initial review; the exact list will be confirmed with you."));
    }
    checklist.appendChild(sourceBox);

    const formCard = make("section", "ease-doc-form-card");
    formCard.setAttribute("aria-labelledby", "ease-doc-form-title");
    formCard.appendChild(make("h3", "", "Send documents for initial review"));
    formCard.appendChild(make("p", "", "You can submit details without attaching files. Upload only records relevant to your enquiry."));
    const form = document.createElement("form");
    form.action = ENDPOINT;
    form.method = "POST";
    form.enctype = "multipart/form-data";
    form.setAttribute("accept-charset", "UTF-8");
    form.setAttribute("data-ease-async", "true");
    form.setAttribute("data-ease-form-type", "document-intake");
    form.id = "easeDocumentIntakeForm";

    const subject = document.createElement("input");
    subject.type = "hidden"; subject.name = "_subject";
    subject.value = "[Document submission] Ease Consultancy";
    form.appendChild(subject);
    const source = document.createElement("input");
    source.type = "hidden"; source.name = "source_page";
    const requestedSourcePage = new URLSearchParams(window.location.search).get("source_page") || "";
    source.value = (requestedSourcePage || pageName || "index.html").slice(0, 120);
    form.appendChild(source);

    const fields = make("div", "ease-doc-fields");
    const nameField = createField("Full name", "full_name", "text", true, "Your name", false);
    const emailField = createField("Email address", "email", "email", true, "name@example.com", false);
    const phoneField = createField("Mobile number", "phone", "tel", true, "Include country code if outside India", false);
    fields.append(nameField.wrap, emailField.wrap, phoneField.wrap);

    if (home) {
      const serviceWrap = make("div", "ease-doc-field");
      const serviceLabel = make("label", "", "Service required");
      serviceLabel.htmlFor = "ease-doc-service";
      const serviceSelect = document.createElement("select");
      serviceSelect.id = "ease-doc-service";
      serviceSelect.name = "service_interest";
      serviceSelect.required = true;
      [
        ["", "Select a service"],
        ["GST Services", "GST Services"],
        ["Income Tax & ITR / TDS", "Income Tax & ITR / TDS"],
        ["Form 15CA / 15CB", "Form 15CA / 15CB"],
        ["Company / LLP / MCA", "Company / LLP / MCA"],
        ["FSSAI Licence", "FSSAI Licence"],
        ["Udyam / MSME Registration", "Udyam / MSME Registration"],
        ["Import Export Code (IEC)", "Import Export Code (IEC)"],
        ["Startup India / DPIIT", "Startup India / DPIIT"],
        ["Trademark", "Trademark"],
        ["EPFO / Payroll / Labour Compliance", "EPFO / Payroll / Labour Compliance"],
        ["Loan / Finance / CMA", "Loan / Finance / CMA"],
        ["Audit / Accounting", "Audit / Accounting"],
        ["Business / Other Advisory", "Business / Other Advisory"]
      ].forEach(pair => {
        const option = document.createElement("option");
        option.value = pair[0]; option.textContent = pair[1];
        serviceSelect.appendChild(option);
      });
      serviceWrap.append(serviceLabel, serviceSelect);
      fields.appendChild(serviceWrap);
      serviceSelect.addEventListener("change", () => {
        const value = serviceSelect.value.toLowerCase();
        const key = value.indexOf("gst") >= 0 ? "gst"
          : value.indexOf("15ca") >= 0 || value.indexOf("15cb") >= 0 ? "remit"
          : value.indexOf("income") >= 0 ? "income"
          : value.indexOf("company") >= 0 ? "mca"
          : value.indexOf("fssai") >= 0 ? "fssai"
          : value.indexOf("udyam") >= 0 ? "udyam"
          : value.indexOf("import") >= 0 ? "iec"
          : value.indexOf("startup") >= 0 ? "startup"
          : value.indexOf("trademark") >= 0 ? "trademark"
          : value.indexOf("epfo") >= 0 || value.indexOf("payroll") >= 0 ? "payroll"
          : value.indexOf("loan") >= 0 ? "finance"
          : value.indexOf("audit") >= 0 || value.indexOf("accounting") >= 0 ? "audit" : "general";
        const p = profiles[key];
        checklistTitle.textContent = p.title;
        renderList(list, p.docs);
        note.textContent = p.note;
        sourceBox.replaceChildren();
        makeSources(sourceBox, p.sources);
        if (!p.sources.length) {
          sourceBox.appendChild(make("p", "ease-doc-note", "No single official checklist applies to this advisory assignment. These are typical records for initial review; the exact list will be confirmed with you."));
        }
        title.textContent = "Quick submit documents for " + serviceSelect.options[serviceSelect.selectedIndex].text;
      });
    } else {
      const service = document.createElement("input");
      service.type = "hidden"; service.name = "service_interest"; service.value = serviceName;
      form.appendChild(service);
    }

    const messageField = createField("Anything we should know? (optional)", "message", "textarea", false, "Mention the period, application type or specific help required.", true);
    fields.appendChild(messageField.wrap);
    const filesWrap = make("div", "ease-doc-field ease-doc-field--full");
    const filesLabel = make("label", "", "Attach supporting documents (optional)");
    filesLabel.htmlFor = "ease-doc-files";
    const filesInput = document.createElement("input");
    filesInput.type = "file";
    filesInput.id = "ease-doc-files";
    filesInput.name = "documents";
    filesInput.multiple = true;
    filesInput.accept = ACCEPT;
    filesInput.setAttribute("aria-describedby", "ease-doc-file-help ease-doc-file-summary");
    const fileHelp = make("span", "ease-doc-file-summary", "PDF, JPG, PNG, DOCX, XLSX or CSV · Up to 8 files · 8 MB per file · 20 MB total.");
    fileHelp.id = "ease-doc-file-help";
    const fileSummary = make("div", "ease-doc-file-summary", "No files selected.");
    fileSummary.id = "ease-doc-file-summary";
    fileSummary.setAttribute("aria-live", "polite");
    filesWrap.append(filesLabel, filesInput, fileHelp, fileSummary);
    fields.appendChild(filesWrap);
    form.appendChild(fields);

    const consent = make("label", "ease-doc-consent");
    const consentBox = document.createElement("input");
    consentBox.type = "checkbox";
    consentBox.name = "document_sharing_consent";
    consentBox.value = "I am authorised to share these documents for this enquiry.";
    consentBox.required = true;
    const consentText = make("span", "", "I confirm that I am authorised to share the selected documents for this enquiry and agree to the website Privacy Policy.");
    const policyLink = make("a", "", "Privacy Policy");
    policyLink.href = "/privacy-policy.html";
    consentText.appendChild(document.createTextNode(" "));
    consentText.appendChild(policyLink);
    consent.append(consentBox, consentText);
    form.appendChild(consent);

    const challengeWrap = make("div", "ease-doc-field ease-doc-field--full");
    const challengeLabel = make("label", "", "Security verification");
    const challenge = make("div");
    challenge.id = "ease-doc-turnstile";
    challengeWrap.append(challengeLabel, challenge);
    form.appendChild(challengeWrap);

    const submit = make("button", "ease-doc-submit", "Submit documents");
    submit.type = "submit";
    form.appendChild(submit);
    formCard.appendChild(form);
    formCard.appendChild(make("p", "ease-doc-privacy", "Do not upload passwords, OTPs, bank login details or full payment-card details. For highly sensitive identity or financial records, ask us to confirm the appropriate channel first. This is an enquiry upload, not a client portal or a government filing."));
    grid.append(checklist, formCard);
    inner.appendChild(grid);
    section.appendChild(inner);

    filesInput.addEventListener("change", () => {
      const files = Array.from(filesInput.files || []);
      let error = "";
      const total = files.reduce((sum, file) => sum + file.size, 0);
      if (files.length > MAX_FILES) error = "Please select no more than " + MAX_FILES + " files.";
      if (!error && files.some(file => file.size > MAX_FILE_BYTES)) error = "Each file must be 8 MB or smaller.";
      if (!error && total > MAX_TOTAL_BYTES) error = "The combined file size must be 20 MB or smaller.";
      if (!error && files.some(file => {
        const ext = (file.name.split(".").pop() || "").toLowerCase();
        return !ACCEPTED_EXTENSIONS.has(ext);
      })) error = "One or more files use an unsupported format. Please use PDF, JPG, PNG, DOCX, XLSX or CSV.";
      filesInput.setCustomValidity(error);
      filesInput.setAttribute("aria-invalid", error ? "true" : "false");
      fileSummary.textContent = error || (files.length
        ? files.length + " file(s) selected · " + (total / (1024 * 1024)).toFixed(2) + " MB total: " + files.map(file => file.name).join(", ")
        : "No files selected.");
    });
    form.addEventListener("reset", () => {
      filesInput.setCustomValidity("");
      filesInput.removeAttribute("aria-invalid");
      fileSummary.textContent = "No files selected.";
      if (window.turnstile && challenge.dataset.widgetId) {
        try { window.turnstile.reset(challenge.dataset.widgetId); } catch (_) {}
      }
    });
    form.addEventListener("submit", event => {
      const files = Array.from(filesInput.files || []);
      const total = files.reduce((sum, file) => sum + file.size, 0);
      if (files.length > MAX_FILES || files.some(file => file.size > MAX_FILE_BYTES) || total > MAX_TOTAL_BYTES) {
        event.preventDefault();
        filesInput.reportValidity();
      }
      if (home) {
        const selected = form.querySelector('[name="service_interest"]');
        if (selected && !selected.value) {
          event.preventDefault();
          selected.focus();
          selected.reportValidity();
        }
      }
    }, true);
    return section;
  }

  addStyles();
  if (isHome) {
    const finder = document.getElementById("quick-service-finder");
    const section = buildSection(true);
    if (finder) finder.insertAdjacentElement("afterend", section);
    else {
      const hero = document.querySelector(".hero, .hero-section");
      if (hero) hero.insertAdjacentElement("afterend", section);
      else document.body.appendChild(section);
    }
    const addQuickLink = (container, label) => {
      if (!container || container.querySelector(".ease-doc-quick-link")) return;
      const link = make("a", "ease-doc-quick-link", label);
      link.href = "#ease-document-intake";
      container.appendChild(link);
    };
    addQuickLink(document.querySelector(".hero-actions"), "Quick Submit Documents");
    addQuickLink(document.querySelector(".quick-service-footer-actions"), "Quick Submit Documents");
  } else {
    const section = buildSection(false);
    const hero = document.querySelector("main > .hero, main .hero, .hero, .hero-section");
    if (hero) hero.insertAdjacentElement("afterend", section);
    else {
      const footer = document.querySelector("footer");
      if (footer) footer.insertAdjacentElement("beforebegin", section);
      else document.body.appendChild(section);
    }
  }
  const documentChallenge = document.getElementById("ease-doc-turnstile");
  if (documentChallenge) {
    loadTurnstile().then(api => {
      const widgetId = api.render(documentChallenge, { sitekey: TURNSTILE_SITE_KEY, action: "document_upload", theme: "light", "refresh-expired": "auto" });
      documentChallenge.dataset.widgetId = String(widgetId);
    }).catch(() => {
      documentChallenge.textContent = "Security verification could not load. Refresh the page before submitting documents.";
    });
  }

  if (window.location.hash === "#ease-document-intake") {
    const target = document.getElementById("ease-document-intake");
    if (target) {
      const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.requestAnimationFrame(() => target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }));
    }
  }
})();
