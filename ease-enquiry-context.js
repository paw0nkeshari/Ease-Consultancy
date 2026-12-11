/* Preserve service context when a visitor moves from a service page to an enquiry or consultation form. */
(() => {
  "use strict";

  const pageName = (window.location.pathname.split("/").pop() || "index.html").trim();
  const normalizedPage = pageName.toLowerCase();
  const isContactPage = normalizedPage === "contact.html";
  const isBookingPage = normalizedPage === "consultation-availability.html";
  const genericPages = new Set([
    "", "index.html", "services.html", "contact.html", "about.html",
    "career.html", "consultation-availability.html", "privacy-policy.html",
    "terms-and-conditions.html", "terms-disclaimer.html", "thank-you.html",
    "updates.html", "404.html", "owner profile page.html"
  ]);

  if (!isContactPage && !isBookingPage) {
    let serviceName = "";
    if (!genericPages.has(normalizedPage)) {
      const heading = document.querySelector("main h1, h1");
      serviceName = (heading?.textContent || document.title.split("|")[0] || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100);
      if (/^(home|services|contact us|about us|privacy policy|terms and conditions)$/i.test(serviceName)) {
        serviceName = "";
      }
    }

    document.querySelectorAll('a[href]').forEach(link => {
      try {
        const target = new URL(link.getAttribute("href"), window.location.href);
        if (target.origin !== window.location.origin) return;
        const isHandoff = /\/(?:contact|consultation-availability)\.html$/i.test(target.pathname);
        if (!isHandoff) return;
        if (serviceName) target.searchParams.set("service", serviceName);
        target.searchParams.set("from", pageName);
        link.setAttribute("href", target.pathname + target.search + target.hash);
      } catch (_) {
        /* Leave malformed or non-standard links unchanged. */
      }
    });
    return;
  }

  const form = document.getElementById(isBookingPage ? "bookingForm" : "contactForm");
  if (!form) return;

  const params = new URLSearchParams(window.location.search);
  const serviceName = (params.get("service") || "").replace(/\s+/g, " ").trim().slice(0, 100);
  const serviceField = form.querySelector(isBookingPage
    ? '[name="consultation_topic"]'
    : '[name="service_interest"]');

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
    if (subject) {
      subject.value = (isBookingPage ? "Consultation request" : "Website enquiry")
        + " – " + serviceName + " – Ease Consultancy";
    }
  }

  const rawSource = params.get("from") || "";
  const sourcePage = rawSource.split(/[?#]/)[0].replace(/^\/+/, "")
    .replace(/[^a-zA-Z0-9 _./-]/g, "").slice(0, 120);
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
