/* Ease Consultancy bilingual UI — English/Hindi.
 * This first release translates shared navigation and the main public pages.
 * It deliberately leaves legal wording, regulatory notices, form values and
 * service-specific technical terms untouched unless an approved translation exists.
 */
(() => {
  "use strict";
  if (window.__EASE_LANGUAGE_SWITCH__) return;
  window.__EASE_LANGUAGE_SWITCH__ = true;

  const STORAGE_KEY = "ease-site-language";
  const readLanguage = () => {
    try { return localStorage.getItem(STORAGE_KEY) === "hi" ? "hi" : "en"; }
    catch (_) { return "en"; }
  };
  let language = readLanguage();

  const common = {
    "Home": "होम",
    "Services": "सेवाएँ",
    "Calculator": "कैलकुलेटर",
    "About Us": "हमारे बारे में",
    "Business Updates": "व्यावसायिक अपडेट",
    "Search services and pages…": "सेवाएँ और पेज खोजें…",
    "Search website services and pages": "वेबसाइट की सेवाएँ और पेज खोजें",
    "Submit Documents": "दस्तावेज़ जमा करें",
    "Careers": "करियर",
    "Book a Consultation": "परामर्श बुक करें",
    "Contact Us": "संपर्क करें",
    "Terms of Use": "उपयोग की शर्तें",
    "Privacy Policy": "गोपनीयता नीति",
    "Service Disclaimer": "सेवा अस्वीकरण",
    "Skip to main content": "मुख्य सामग्री पर जाएँ",
    "Accounting, taxation & business advisory": "अकाउंटिंग, टैक्सेशन और बिज़नेस एडवाइजरी",
    "INDIA STANDARD TIME": "भारतीय मानक समय",
    "Explore Our Services": "हमारी सेवाएँ देखें",
    "Talk to Us": "हमसे बात करें",
    "Explore Service": "सेवा देखें",
    "Discuss Your Requirement": "अपनी आवश्यकता पर चर्चा करें",
    "Browse Services": "सेवाएँ देखें",
    "Browse all services": "सभी सेवाएँ देखें",
    "Send Enquiry": "पूछताछ भेजें",
    "Your Name": "आपका नाम",
    "Email Address": "ईमेल पता",
    "Your Message": "आपका संदेश",
    "Office": "कार्यालय",
    "Phone": "फ़ोन",
    "Email addresses": "ईमेल पते",
    "Service queries": "सेवा संबंधी पूछताछ",
    "General contact": "सामान्य संपर्क",
    "Information": "जानकारी",
    "All": "सभी",
    "Income Tax": "आयकर",
    "GST / CBIC": "जीएसटी / CBIC",
    "SEBI": "सेबी",
    "MCA": "एमसीए",
    "RBI": "आरबीआई",
    "EPFO": "ईपीएफओ",
    "ESIC": "ईएसआईसी",
    "CBDT": "सीबीडीटी",
    "View official update": "आधिकारिक अपडेट देखें"
  };

  const pages = {
    "index.html": {
      html: {
        ".hero h1": "भारत भर में अकाउंटिंग, GST और टैक्स सहायता",
        ".visual-card h3": "वित्तीय काम, अब आसान।",
        "#quick-service-title": "आपको किस काम में सहायता चाहिए?"
      },
      text: {
        ".hero .eyebrow": "पेशेवर वित्तीय मार्गदर्शन",
        ".hero-copy": "अकाउंटिंग, GST रजिस्ट्रेशन या रिटर्न फाइलिंग, इनकम टैक्स रिटर्न (ITR), TDS, पेरोल, ऑडिट या बिज़नेस लोन दस्तावेज़ों में सहायता चाहिए? Ease Consultancy भारत भर में ऑनलाइन माध्यम से व्यक्तियों, स्टार्टअप और व्यवसायों को व्यावहारिक सहायता प्रदान करती है।",
        ".visual-card > p": "अकाउंटिंग, टैक्सेशन, वित्तीय योजना और बिज़नेस एडवाइजरी के लिए व्यावहारिक सहायता—ताकि आप सोच-समझकर निर्णय ले सकें।",
        ".visual-stat:nth-child(1) span": "मुख्य सहायता क्षेत्र",
        ".visual-stat:nth-child(2) span": "कार्यप्रवाह के चरण",
        ".visual-stat:nth-child(3) span": "मार्गदर्शक सिद्धांत",
        ".visual-stat-note": "ये विवरण हमारी मुख्य सेवा व्यवस्था बताते हैं।",
        ".quick-service-kicker": "अपनी आवश्यकता से शुरुआत करें",
        ".quick-service-intro p": "अपनी आवश्यकता से सबसे मिलता-जुलता विकल्प चुनें। संबंधित सेवा पेज पर सेवाओं का दायरा, आवश्यक जानकारी और शुरुआत करने का तरीका देखें।",
        ".quick-service-all": "सभी सेवाएँ देखें",
        "#quick-accounting-bookkeeping strong": "अकाउंटिंग और बुककीपिंग",
        "#quick-accounting-bookkeeping small": "बुक्स, बैंक मिलान और वित्तीय विवरण",
        "#quick-gst-services strong": "GST सेवाएँ",
        "#quick-gst-services small": "रजिस्ट्रेशन, रिटर्न और GST अनुपालन सहायता",
        "#quick-income-tax-tds strong": "इनकम टैक्स और TDS",
        "#quick-income-tax-tds small": "ITR फाइलिंग, TDS रिटर्न और टैक्स सहायता",
        "#quick-audit-assurance strong": "ऑडिट और एश्योरेंस",
        "#quick-audit-assurance small": "स्टैच्यूटरी, टैक्स, इंटरनल और विशेष ऑडिट सहायता",
        "#quick-company-llp strong": "कंपनी और LLP सेवाएँ",
        "#quick-company-llp small": "व्यवसाय रजिस्ट्रेशन, MCA फाइलिंग और डायरेक्टर KYC",
        "#quick-payroll-labour strong": "पेरोल और श्रम अनुपालन",
        "#quick-payroll-labour small": "सैलरी प्रोसेसिंग, PF, ESI और संबंधित सहायता",
        "#quick-loan-finance strong": "लोन और वित्त सहायता",
        "#quick-loan-finance small": "प्रोजेक्ट रिपोर्ट, CMA डेटा और लोन दस्तावेज़",
        "#quick-startup-business strong": "स्टार्टअप और बिज़नेस एडवाइजरी",
        "#quick-startup-business small": "व्यवसाय स्थापना, योजना और विकास सहायता"
      }
    },
    "services.html": {
      html: {
        ".hero h1": "हमारी <span>सेवाएँ</span>",
        ".hero-card h3": "आपकी वित्तीय ज़रूरतों के लिए एक ही जगह।",
        "#services > .section-head h2": "आसान निर्णय के लिए व्यवस्थित पेशेवर सेवाएँ।"
      },
      text: {
        ".hero .eyebrow": "व्यवसाय के लिए संपूर्ण सहायता",
        ".hero p": "अकाउंटिंग, टैक्सेशन, अनुपालन, वित्त और बिज़नेस एडवाइजरी की व्यावहारिक सेवाएँ देखें, जो व्यक्तियों, उद्यमियों और व्यवसायों को आगे बढ़ने में सहायता करती हैं।",
        ".hero-card > p": "दैनिक अनुपालन से लेकर रणनीतिक व्यावसायिक सहायता तक, अपनी आवश्यकताओं को एक ही पेशेवर मंच पर व्यवस्थित करें।",
        "#services > .section-head .kicker": "हम क्या करते हैं",
        "#services > .section-head p": "जिस क्षेत्र में सहायता चाहिए, उसे चुनें। हर सेवा अपने मौजूदा समर्पित पेज से जुड़ी है, इसलिए वेबसाइट का मौजूदा नेविगेशन बना रहेगा।",
        ".service-quick-label": "यहाँ जाएँ",
        ".service-quick-nav a[href='#accounting-bookkeeping']": "अकाउंटिंग",
        ".service-quick-nav a[href='#income-tax-services']": "इनकम टैक्स",
        ".service-quick-nav a[href='#gst-services']": "GST",
        ".service-quick-nav a[href='#salary-slip-payroll']": "पेरोल",
        ".service-quick-nav a[href='#pan-aadhaar-msme']": "PAN और MSME",
        ".service-card a.service-link": "सेवा देखें"
      }
    },
    "about.html": {
      html: {
        ".hero h1": "आपकी <span>प्रगति</span> को ध्यान में रखकर।",
        ".hero-card h3": "हम सलाह देते हैं। साथ मिलकर काम करते हैं। आगे बढ़ते हैं।",
        "#who-we-are .section-head h2": "जटिल व्यावसायिक आवश्यकताओं को समझना और उन पर काम करना आसान बनाना।"
      },
      text: {
        ".hero .eyebrow": "Ease Consultancy के बारे में",
        ".hero-inner > div > p": "व्यवसाय, HR, वित्त और अनुपालन से जुड़ी विकास रणनीतियों में आपका सहयोगी—व्यावहारिक विशेषज्ञता और मानवीय दृष्टिकोण के साथ।",
                ".hero-card > p:first-of-type": "Ease Consultancy व्यवसाय रणनीति, मानव संसाधन, अनुपालन और वित्तीय प्रबंधन से जुड़े क्षेत्रों में व्यक्तियों, स्टार्टअप और उद्यमों को व्यावहारिक सहायता के विकल्प प्रदान करती है। प्रत्येक पूछताछ का दायरा आवश्यकता और उपलब्ध रिकॉर्ड के आधार पर तय किया जाता है।",
        ".story h3": "परस्पर जुड़ी व्यावसायिक आवश्यकताओं के लिए सहयोग।",
        ".story p:nth-of-type(1)": "Ease Consultancy व्यवसाय रणनीति, मानव संसाधन, अनुपालन और वित्तीय प्रबंधन से जुड़े क्षेत्रों में व्यक्तियों, स्टार्टअप और उद्यमों को व्यावहारिक जानकारी और सहायता के विकल्प प्रदान करती है।",
        ".story p:nth-of-type(2)": "सेवा सूची में वित्तीय योजना, कराधान और संबंधित व्यावसायिक आवश्यकताओं के विकल्प शामिल हैं। उपलब्ध कार्य-सीमा आवश्यकता और संबंधित रिकॉर्ड की प्रारंभिक समीक्षा के बाद तय की जाती है।",
        ".values-card h3": "हमारा दृष्टिकोण",
        ".values-card li:nth-child(1)": "कई सेवा क्षेत्रों में सहयोग",
        ".values-card li:nth-child(3)": "आवश्यकता के अनुसार सेवा-सीमा",
        ".stats-kicker": "हमारे काम की एक झलक",
        ".stats-note": "ये संख्याएँ इस पेज पर बताए गए सेवा ढाँचे का वर्णन करती हैं।",
        ".values-card li:nth-child(2)": "पारदर्शी और नैतिक मार्गदर्शन",
        ".values-card li:nth-child(4)": "व्यावहारिक और विकासोन्मुख सहयोग",
        "#who-we-are .section-head .kicker": "हम कौन हैं",
        "#who-we-are .section-head p": "Ease Consultancy व्यक्तियों, उद्यमियों, स्टार्टअप, SMEs और संगठनों के लिए वित्तीय, टैक्सेशन, अकाउंटिंग, अनुपालन और व्यावसायिक आवश्यकताओं को सरल बनाने के उद्देश्य से काम करती है।",
        ".about-detail-card:nth-child(1) h3": "हमारा मिशन",
        ".about-detail-card:nth-child(1) p": "पेशेवर वित्तीय और अनुपालन संबंधी जानकारी को समझना, व्यवस्थित करना और उस पर काम करना आसान बनाना।",
        ".about-detail-card:nth-child(2) h3": "हमारा दृष्टिकोण",
        ".about-detail-card:nth-child(2) p": "हम व्यवस्थित दस्तावेज़ीकरण, व्यावहारिक स्पष्टीकरण, पारदर्शी संवाद और ग्राहक की वास्तविक स्थिति से जुड़ी आवश्यकताओं पर ध्यान देते हैं।",
        ".about-detail-card:nth-child(3) h3": "हमारे मूल्य",
        ".about-detail-card:nth-child(3) p": "सटीकता, गोपनीयता, पेशेवर व्यवहार, जवाबदेही और निरंतर सीखना हमारे काम का आधार हैं।",
        ".about-purpose-card h3": "हम कैसे काम करते हैं",
        ".about-purpose-card.light h3": "पेशेवर सूचना",
        ".about-purpose-card.light > p": "इस वेबसाइट की जानकारी सामान्य उद्देश्य के लिए है। किसी विशेष कार्य के लिए सलाह तथ्यों, दस्तावेज़ों, लागू कानून, वर्तमान नियामकीय आवश्यकताओं और तय कार्य-सीमा पर निर्भर करती है।"
      }
    },
    "contact.html": {
      html: { ".hero h1": "हमसे <span>संपर्क करें</span>", ".info-card h2": "हम सहायता के लिए उपलब्ध हैं।", ".form-card h2": "हमें बताएँ कि आपको क्या चाहिए।" },
      text: {
        ".hero .eyebrow": "आइए, व्यवसाय की बात करें",
        ".hero p": "कोई सवाल, आवश्यकता या व्यावसायिक चुनौती है? Ease Consultancy से संपर्क करें और आगे का सही रास्ता समझें।",
        ".info-card .section-kicker": "संपर्क करें",
        ".info-card .intro": "अकाउंटिंग, टैक्सेशन, वित्तीय सलाह और व्यावसायिक सहायता के लिए संपर्क करें। हम आपको अगला कदम समझने में मदद करेंगे।",
        ".contact-direct-whatsapp span": "WhatsApp पर बात करें",
        ".form-card .section-kicker": "पूछताछ भेजें",
        ".form-card > p": "कुछ आवश्यक जानकारी साझा करें, ताकि संपर्क करने से पहले आपकी आवश्यकता समझी जा सके।",
        "label[for='name']": "आपका नाम",
        "label[for='email']": "ईमेल पता",
        "label[for='phone']": "फ़ोन / WhatsApp नंबर (वैकल्पिक)",
        "label[for='serviceInterest']": "आवश्यक सेवा (वैकल्पिक)",
        "label[for='message']": "आपका संदेश",
        "#name": "अपना नाम लिखें",
        "#email": "अपना ईमेल लिखें",
        "#phone": "संपर्क के लिए नंबर लिखें",
        "#message": "बताएँ कि आपको किस सहायता की आवश्यकता है और कोई महत्वपूर्ण समय-सीमा हो तो उसका उल्लेख करें…",
        ".form-note": "आपकी पूछताछ Formspree के माध्यम से सुरक्षित रूप से भेजी जाती है। कृपया पासवर्ड, OTP या कार्ड की पूरी जानकारी साझा न करें।",
        ".submit": "पूछताछ भेजें",
        ".cta-box h2": "सीधे बात करना पसंद करेंगे?",
        ".cta-box p": "अपनी आवश्यकता पर चर्चा करने के लिए हमें कॉल करें।",
        ".cta-box a": "अभी कॉल करें"
      }
    },
    "updates.html": {
      html: { ".updates-heading h1": "व्यवसाय और अनुपालन अपडेट" },
      text: {
        ".updates-heading .section-kicker": "नवीनतम आधिकारिक अपडेट",
        ".updates-heading p": "सरकारी और नियामकीय स्रोतों से चुने गए महत्वपूर्ण बदलाव। कोई कदम उठाने से पहले मूल नोटिस, लागू होने की तारीख और बाद के संशोधनों की जाँच करें।",
        ".update-read": "आधिकारिक अपडेट देखें"
      }
    }
  };

  const pageName = (() => {
    const raw = location.pathname.split("/").pop() || "index.html";
    try { return decodeURIComponent(raw).toLowerCase(); } catch (_) { return raw.toLowerCase(); }
  })();

  const setVisibleText = (element, value) => {
    if (!element) return;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) nodes.push(walker.currentNode);
    if (nodes.length) {
      nodes[0].nodeValue = " " + value + " ";
      nodes.slice(1).forEach(node => { node.nodeValue = ""; });
    } else {
      element.appendChild(document.createTextNode(value));
    }
    element.setAttribute("lang", document.documentElement.dataset.easeContentLanguage || "en");
  };

  const setHTML = (element, value) => {
    if (!element || value === undefined) return;
    element.innerHTML = value;
    element.setAttribute("lang", document.documentElement.dataset.easeContentLanguage || "en");
  };

  // Capture untouched source markup before any language is applied. This makes
  // the English reset deterministic on first load and after a stored Hindi choice.
  const captureOriginals = () => {
    const dictionary = pages[pageName];
    if (dictionary) {
      Object.keys(dictionary.html || {}).forEach(selector => {
        document.querySelectorAll(selector).forEach(element => {
          if (element.dataset.easeOriginalHtml === undefined) element.dataset.easeOriginalHtml = element.innerHTML;
        });
      });
      Object.keys(dictionary.text || {}).forEach(selector => {
        document.querySelectorAll(selector).forEach(element => {
          if (element.dataset.easeOriginalText === undefined) element.dataset.easeOriginalText = element.textContent;
          if (element.matches("input, textarea") && element.dataset.easeOriginalPlaceholder === undefined) {
            element.dataset.easeOriginalPlaceholder = element.placeholder;
          }
        });
      });
    }
    document.querySelectorAll(".topbar span:first-child").forEach(element => {
      if (element.dataset.easeOriginalText === undefined) element.dataset.easeOriginalText = element.textContent;
    });
    document.querySelectorAll(".update-read").forEach(element => {
      if (element.dataset.easeOriginalAriaLabel === undefined) {
        element.dataset.easeOriginalAriaLabel = element.getAttribute("aria-label") || "";
      }
    });
  };

  const addSwitch = () => {
    const navLinks = document.querySelector(".navbar .nav-links");
    if (!navLinks || navLinks.querySelector("[data-ease-language-switch]")) return;
    const item = document.createElement("li");
    item.className = "ease-language-item";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ease-language-switch";
    button.dataset.easeLanguageSwitch = "true";
    button.setAttribute("aria-label", "Switch website language");
    button.setAttribute("aria-pressed", String(language === "hi"));
    button.addEventListener("click", () => {
      language = language === "en" ? "hi" : "en";
      try { localStorage.setItem(STORAGE_KEY, language); } catch (_) {}
      applyLanguage();
    });
    item.appendChild(button);
    const modeItem = navLinks.querySelector("#modeToggle")?.closest("li");
    if (modeItem) navLinks.insertBefore(item, modeItem);
    else navLinks.appendChild(item);
  };

  const addStyles = () => {
    if (document.getElementById("ease-language-switch-style")) return;
    const style = document.createElement("style");
    style.id = "ease-language-switch-style";
    style.textContent = `
      .ease-language-item{display:flex!important;align-items:center;justify-content:center;flex:0 0 auto!important;margin:0 4px!important}
      .ease-language-switch{min-width:78px;min-height:42px;padding:8px 12px;border:1px solid var(--gold,#b28a45);border-radius:12px;background:var(--card,#fff);color:var(--ink,#17202a);font-family:inherit;font-size:13px;font-weight:700;line-height:1.2;cursor:pointer;transition:background .18s ease,border-color .18s ease,transform .18s ease}
      .ease-language-switch:hover{background:var(--blue-light,#eee4cf);transform:translateY(-1px)}
      .ease-language-switch:focus-visible{outline:3px solid var(--blue,#1769aa);outline-offset:3px}
      @media(max-width:900px){.ease-language-item{width:100%;margin:5px 0!important}.ease-language-switch{width:100%;min-height:46px}}
      html[data-ease-content-language="hi"] body{font-family:system-ui,"Noto Sans Devanagari","Nirmala UI",sans-serif}
      @media(prefers-reduced-motion:reduce){.ease-language-switch{transition:none!important}.ease-language-switch:hover{transform:none!important}}
    `;
    document.head.appendChild(style);
  };

  const applyLanguage = () => {
    const isHindi = language === "hi";
    // Pages are only partially translated in this release. Keep the document
    // language English and mark each translated region individually as Hindi.
    document.documentElement.lang = "en";
    document.documentElement.dataset.easeContentLanguage = isHindi ? "hi" : "en";
    document.documentElement.dir = "ltr";
    captureOriginals();

    const button = document.querySelector("[data-ease-language-switch]");
    if (button) {
      button.textContent = isHindi ? "English" : "हिंदी";
      button.setAttribute("lang", isHindi ? "en" : "hi");
      button.setAttribute("aria-pressed", String(isHindi));
      button.setAttribute("aria-label", isHindi ? "Switch website language to English" : "वेबसाइट की भाषा हिंदी करें");
      button.title = isHindi ? "Switch to English" : "हिंदी में बदलें";
    }

    const navMap = [
      ["a[href='index.html']", "Home"],
      ["a[href='services.html']", "Services"],
      ["a[href='finance.html']", "Calculator"],
      ["a[href='about.html']", "About Us"],
      ["a[href='updates.html']", "Business Updates"]
    ];
    navMap.forEach(([selector, english]) => {
      const el = document.querySelector(".navbar .nav-links " + selector);
      if (el) setVisibleText(el, isHindi ? common[english] : english);
    });

    const search = document.getElementById("easeNavSearchInput");
    if (search) {
      search.placeholder = isHindi ? common["Search services and pages…"] : "Search services and pages…";
      search.setAttribute("aria-label", isHindi ? common["Search website services and pages"] : "Search website services and pages");
      search.setAttribute("lang", isHindi ? "hi" : "en");
    }
    document.querySelectorAll(".ease-submit-documents-link").forEach(el => setVisibleText(el, isHindi ? common["Submit Documents"] : "Submit Documents"));
    document.querySelectorAll(".ease-submit-documents-footer-link").forEach(el => setVisibleText(el, isHindi ? common["Submit Documents"] : "Submit Documents"));

    document.querySelectorAll(".ease-bottom-quicklinks a").forEach(el => {
      const href = el.getAttribute("href") || "";
      const label = href.startsWith("career") ? "Careers" : href.startsWith("consultation") ? "Book a Consultation" : href.startsWith("contact") ? "Contact Us" : "";
      if (label) setVisibleText(el, isHindi ? common[label] : label);
    });
    document.querySelectorAll(".footer-links a").forEach(el => {
      const href = el.getAttribute("href") || "";
      const label = href.includes("terms-and-conditions") ? "Terms of Use" : href.includes("privacy-policy") ? "Privacy Policy" : href.includes("terms-disclaimer") ? "Service Disclaimer" : "";
      if (label) setVisibleText(el, isHindi ? common[label] : label);
    });

    const topbar = document.querySelector(".topbar span:first-child");
    if (topbar) setVisibleText(topbar, isHindi ? common["Accounting, taxation & business advisory"] : topbar.dataset.easeOriginalText);
    const clockLabel = document.querySelector(".ease-clock-label");
    if (clockLabel) setVisibleText(clockLabel, isHindi ? common["INDIA STANDARD TIME"] : "INDIA STANDARD TIME");

    const dictionary = pages[pageName];
    if (dictionary) {

      Object.entries(dictionary.html || {}).forEach(([selector, value]) => {
        document.querySelectorAll(selector).forEach(element => {
          if (isHindi) setHTML(element, value);
          else if (element.dataset.easeOriginalHtml !== undefined) setHTML(element, element.dataset.easeOriginalHtml);
        });
      });
      Object.entries(dictionary.text || {}).forEach(([selector, value]) => {
        document.querySelectorAll(selector).forEach(element => {
          if (element.dataset.easeOriginalText === undefined) element.dataset.easeOriginalText = element.textContent;
          if (element.matches("input, textarea")) {
            if (element.dataset.easeOriginalPlaceholder === undefined) element.dataset.easeOriginalPlaceholder = element.placeholder;
            element.placeholder = isHindi ? value : element.dataset.easeOriginalPlaceholder;
            element.setAttribute("lang", isHindi ? "hi" : "en");
          } else {
            setVisibleText(element, isHindi ? value : element.dataset.easeOriginalText);
          }
        });
      });

    }

    if (pageName === "updates.html") {
      document.querySelectorAll(".update-filter").forEach(button => {
        const current = button.textContent.trim();
        const english = Object.keys(common).find(key => common[key] === current) || current;
        setVisibleText(button, isHindi ? (common[english] || english) : english);
      });

      document.querySelectorAll(".update-read").forEach(link => {
        const original = link.dataset.easeOriginalAriaLabel || "";
        if (isHindi) link.setAttribute("aria-label", "आधिकारिक अपडेट देखें");
        else if (original) link.setAttribute("aria-label", original);
        else link.removeAttribute("aria-label");
        link.setAttribute("lang", isHindi ? "hi" : "en");
      });

      const status = document.querySelector(".updates-status");
      if (status) {
        const updateCount = () => {
          const match = status.textContent.match(/(\d+)\s*(?:updates|अपडेट)/i) ||
            status.textContent.match(/Showing\s+(\d+)/i);
          if (!match) return;
          const desired = language === "hi" ? `${match[1]} अपडेट दिखाए जा रहे हैं।` : `Showing ${match[1]} updates.`;
          if (status.textContent.trim() !== desired) setVisibleText(status, desired);
        };
        if (status.dataset.easeLanguageObserver !== "1") {
          status.dataset.easeLanguageObserver = "1";
          const observer = new MutationObserver(updateCount);
          observer.observe(status, { childList: true, characterData: true, subtree: true });
        }
        updateCount();
      }
    }
  };

  addStyles();
  captureOriginals();
  addSwitch();
  applyLanguage();
  document.addEventListener("DOMContentLoaded", () => {
    captureOriginals();
    addSwitch();
    applyLanguage();
  });
})();