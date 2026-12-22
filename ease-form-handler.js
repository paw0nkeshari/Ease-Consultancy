/* Ease Consultancy form enhancement.
 * Keeps native Formspree POST as the no-JavaScript fallback.
 * Provides accessible inline status, duplicate-submit protection and IST date validation.
 */
(() => {
  "use strict";

  const addStyles = () => {
    if (document.getElementById("ease-form-handler-styles")) return;
    const style = document.createElement("style");
    style.id = "ease-form-handler-styles";
    style.textContent = `
      .ease-honeypot {
        position: absolute !important;
        left: -10000px !important;
        top: auto !important;
        width: 1px !important;
        height: 1px !important;
        overflow: hidden !important;
      }
      .ease-form-status {
        margin: 12px 0;
        padding: 12px 14px;
        border: 1px solid var(--line, #ded6c6);
        border-left: 3px solid var(--gold, #b28a45);
        border-radius: 10px;
        background: var(--card, #fffaf0);
        color: var(--ink, #293a30);
        font-size: 13px;
        line-height: 1.55;
      }
      .ease-form-status[data-state="error"] {
        border-left-color: #a34b3f;
      }
      .ease-form-status[data-state="success"] {
        position: fixed;
        inset: 0;
        z-index: 20000;
        display: grid;
        place-items: center;
        box-sizing: border-box;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        max-width: none;
        margin: 0;
        padding: 22px;
        border: 0;
        border-radius: 0;
        background: rgba(7, 18, 32, .66);
        color: #172b3b;
        box-shadow: none;
        backdrop-filter: blur(9px);
        -webkit-backdrop-filter: blur(9px);
        animation: ease-success-backdrop-in .2s ease-out both;
      }
      .ease-success-card {
        position: relative;
        width: min(100%, 460px);
        max-height: min(82vh, 680px);
        overflow: auto;
        box-sizing: border-box;
        padding: 34px 30px 28px;
        border: 1px solid rgba(226, 232, 240, .9);
        border-radius: 24px;
        background: linear-gradient(155deg, #ffffff 0%, #f8fbff 100%);
        color: #172b3b;
        text-align: center;
        box-shadow: 0 28px 90px rgba(2, 12, 27, .3);
        animation: ease-success-card-in .28s cubic-bezier(.2,.8,.2,1) both;
      }
      .ease-success-close {
        position: absolute;
        top: 12px;
        right: 13px;
        display: grid;
        width: 36px;
        height: 36px;
        place-items: center;
        border: 1px solid #e3eaf1;
        border-radius: 11px;
        background: #fff;
        color: #536579;
        font-size: 23px;
        line-height: 1;
        cursor: pointer;
      }
      .ease-success-close:hover { background: #f1f6fa; color: #172b3b; }
      .ease-success-mark {
        display: grid;
        width: 72px;
        height: 72px;
        margin: 2px auto 19px;
        place-items: center;
        border: 1px solid #b9e8cf;
        border-radius: 22px;
        background: linear-gradient(145deg, #e5faee, #d2f4e1);
        color: #16834b;
        font-size: 38px;
        font-weight: 800;
        line-height: 1;
        box-shadow: 0 10px 25px rgba(22, 131, 75, .12);
      }
      .ease-success-eyebrow {
        display: block;
        margin: 0 0 9px;
        color: #16834b;
        font-size: 11px;
        font-weight: 850;
        letter-spacing: 1.5px;
      }
      .ease-success-title {
        margin: 0 auto 12px;
        color: #132a3d;
        font-size: clamp(23px, 5vw, 29px);
        font-weight: 800;
        line-height: 1.2;
        letter-spacing: -.6px;
      }
      .ease-success-message {
        margin: 0 auto;
        max-width: 370px;
        color: #526579;
        font-size: 14px;
        line-height: 1.75;
        overflow-wrap: anywhere;
      }
      .ease-success-footnote {
        margin: 19px 0 21px;
        padding-top: 16px;
        border-top: 1px solid #e7edf3;
        color: #718195;
        font-size: 12px;
        line-height: 1.55;
      }
      .ease-success-done {
        display: inline-flex;
        min-width: 142px;
        min-height: 46px;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 12px 22px;
        border: 0;
        border-radius: 13px;
        background: linear-gradient(135deg, #1769aa, #0b3b66);
        color: #fff;
        font: inherit;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 9px 22px rgba(23, 105, 170, .22);
        transition: transform .18s ease, box-shadow .18s ease;
      }
      .ease-success-done:hover {
        transform: translateY(-1px);
        box-shadow: 0 12px 26px rgba(23, 105, 170, .28);
      }
      .ease-success-close:focus-visible,
      .ease-success-done:focus-visible {
        outline: 3px solid rgba(23, 105, 170, .35);
        outline-offset: 3px;
      }
      body.dark .ease-success-card,
      body.midnight .ease-success-card,
      body.theme-midnight .ease-success-card {
        border-color: #2c455c;
        background: linear-gradient(155deg, #142a3d 0%, #102235 100%);
        color: #edf5fc;
      }
      body.dark .ease-success-title,
      body.midnight .ease-success-title,
      body.theme-midnight .ease-success-title { color: #f3f8fd; }
      body.dark .ease-success-message,
      body.midnight .ease-success-message,
      body.theme-midnight .ease-success-message { color: #c2d0dd; }
      body.dark .ease-success-footnote,
      body.midnight .ease-success-footnote,
      body.theme-midnight .ease-success-footnote { border-top-color: #2c455c; color: #a9bbca; }
      body.dark .ease-success-close,
      body.midnight .ease-success-close,
      body.theme-midnight .ease-success-close { border-color: #34516a; background: #1b354b; color: #d8e5f0; }
      body.dark .ease-success-close:hover,
      body.midnight .ease-success-close:hover,
      body.theme-midnight .ease-success-close:hover { background: #25435b; }
      @keyframes ease-success-backdrop-in { from { opacity: 0; } to { opacity: 1; } }
      @keyframes ease-success-card-in { from { opacity: 0; transform: translateY(12px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @media (max-width: 520px) {
        .ease-form-status[data-state="success"] { padding: 16px; }
        .ease-success-card { padding: 31px 21px 23px; border-radius: 21px; }
        .ease-success-mark { width: 64px; height: 64px; border-radius: 19px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .ease-form-status[data-state="success"], .ease-success-card { animation: none !important; }
        .ease-success-done { transition: none; }
      }
      .ease-form-status[hidden] { display: none !important; }
      form[data-ease-async] button[type="submit"]:disabled {
        opacity: .68;
        cursor: wait;
      }
    `;
    document.head.appendChild(style);
  };

  const istToday = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return values.year + "-" + values.month + "-" + values.day;
  };

  const closeSuccessPopup = node => {
    if (!node || node.hidden) return;
    if (node.__easeSuccessKeyHandler) {
      document.removeEventListener("keydown", node.__easeSuccessKeyHandler);
      node.__easeSuccessKeyHandler = null;
    }
    node.onclick = null;
    node.hidden = true;
    node.replaceChildren();
    node.removeAttribute("data-state");
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    document.body.style.overflow = node.__easePreviousBodyOverflow || "";
    const focusTarget = node.__easeForm?.querySelector('button[type="submit"], input[type="submit"]');
    try {
      if (focusTarget && !focusTarget.disabled) focusTarget.focus({ preventScroll: true });
      else if (node.__easePreviousFocus?.isConnected) node.__easePreviousFocus.focus({ preventScroll: true });
    } catch (_) {}
    node.__easeForm = null;
    node.__easePreviousFocus = null;
  };

  const showSuccessPopup = (node, message, form) => {
    if (!node) return;
    if (!node.hidden && node.dataset.state === "success") closeSuccessPopup(node);

    node.__easePreviousFocus = document.activeElement;
    node.__easePreviousBodyOverflow = document.body.style.overflow;
    node.__easeForm = form || node.closest("form");
    document.body.style.overflow = "hidden";

    node.replaceChildren();
    node.dataset.state = "success";
    node.hidden = false;
    node.setAttribute("role", "presentation");
    node.setAttribute("aria-live", "off");

    const dialog = document.createElement("section");
    dialog.className = "ease-success-card";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "ease-success-title");
    dialog.setAttribute("aria-describedby", "ease-success-message");
    dialog.setAttribute("tabindex", "-1");

    const closeButton = document.createElement("button");
    closeButton.className = "ease-success-close";
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close confirmation");
    closeButton.textContent = "×";

    const mark = document.createElement("div");
    mark.className = "ease-success-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "✓";

    const eyebrow = document.createElement("span");
    eyebrow.className = "ease-success-eyebrow";
    eyebrow.textContent = "SUBMISSION CONFIRMED";

    const title = document.createElement("h2");
    title.className = "ease-success-title";
    title.id = "ease-success-title";
    const formId = (form || node.closest("form"))?.id || "";
    title.textContent = formId === "easeDocumentIntakeForm"
      ? "Documents submitted successfully"
      : formId === "bookingForm"
        ? "Consultation request received"
        : formId === "careerForm"
          ? "Your interest has been submitted"
          : "Your enquiry has been sent";

    const description = document.createElement("p");
    description.className = "ease-success-message";
    description.id = "ease-success-message";
    description.textContent = String(message || "Thank you. Your submission has been received.");

    const note = document.createElement("p");
    note.className = "ease-success-footnote";
    note.textContent = "You can close this message and continue browsing the website.";

    const doneButton = document.createElement("button");
    doneButton.className = "ease-success-done";
    doneButton.type = "button";
    doneButton.textContent = "Done";

    dialog.append(closeButton, mark, eyebrow, title, description, note, doneButton);
    node.appendChild(dialog);

    const close = () => closeSuccessPopup(node);
    closeButton.addEventListener("click", close);
    doneButton.addEventListener("click", close);
    node.onclick = event => {
      if (event.target === node) close();
    };

    node.__easeSuccessKeyHandler = event => {
      if (node.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = [closeButton, doneButton].filter(element => !element.disabled);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", node.__easeSuccessKeyHandler);
    try { doneButton.focus({ preventScroll: true }); } catch (_) {}
  };

  const setStatus = (node, message, state, form) => {
    if (state === "success") {
      showSuccessPopup(node, message, form);
      return;
    }
    node.replaceChildren();
    node.textContent = message;
    node.dataset.state = state || "info";
    node.hidden = false;
    if (state === "error") {
      try { node.focus({ preventScroll: true }); } catch (_) {}
    }
  };

  const initForm = form => {
    if (form.dataset.easeAsyncReady === "true") return;
    form.dataset.easeAsyncReady = "true";

    const status = form.querySelector(".ease-form-status") || document.createElement("div");
    status.className = "ease-form-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.setAttribute("tabindex", "-1");
    status.hidden = true;
    if (!status.parentNode) {
      const submitButton = form.querySelector('button[type="submit"], input[type="submit"]');
      if (submitButton) form.insertBefore(status, submitButton);
      else form.appendChild(status);
    }

    const button = form.querySelector('button[type="submit"], input[type="submit"]');
    const originalButtonText = button
      ? (button.tagName === "INPUT" ? button.value : button.innerHTML)
      : "";

    const honeypot = form.querySelector('input[name="_gotcha"]');
    if (honeypot) {
      honeypot.setAttribute("tabindex", "-1");
      honeypot.setAttribute("autocomplete", "off");
      honeypot.setAttribute("aria-hidden", "true");
    }

    const dateInput = form.querySelector('input[name="preferred_date"]');
    if (dateInput && !dateInput.min) dateInput.min = istToday();

    let sending = false;
    let serverProvidedErrorMessage = "";
    form.addEventListener("submit", async event => {
      if (sending) {
        event.preventDefault();
        return;
      }
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      event.preventDefault();
      if (honeypot && honeypot.value.trim()) {
        form.reset();
        setStatus(status, "Thank you. Your request has been received.", "success", form);
        return;
      }

      const endpoint = form.getAttribute("action");
      const isDocumentIntake = form.dataset.easeFormType === "document-intake";
      if (isDocumentIntake) {
        const challengeToken = String(new FormData(form).get("cf-turnstile-response") || "").trim();
        if (!challengeToken) {
          setStatus(status, "Please complete the security verification before submitting your documents.", "error");
          return;
        }
      }
      const expectedDriveEndpoint = "https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/documents/upload";
      const validEndpoint = isDocumentIntake
        ? endpoint === expectedDriveEndpoint
        : !!endpoint && /^https:\/\/formspree\.io\/f\//i.test(endpoint);
      if (!validEndpoint) {
        setStatus(status, "The form is not configured correctly. Please contact us by phone or WhatsApp.", "error");
        return;
      }

      sending = true;
      serverProvidedErrorMessage = "";
      form.setAttribute("aria-busy", "true");
      if (button) {
        button.disabled = true;
        if (button.tagName === "INPUT") button.value = "Sending…";
        else button.textContent = "Sending…";
      }
      setStatus(status, "Submitting your request securely…", "info");

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), isDocumentIntake ? 90000 : 28000);

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          body: new FormData(form),
          headers: { "Accept": "application/json" },
          signal: controller.signal
        });

        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          const serverMessage = Array.isArray(result.errors) && result.errors.length
            ? result.errors.map(item => item.message).filter(Boolean).slice(0, 2).join(" ")
            : String(result.error || "");
          if (isDocumentIntake && serverMessage) {
            serverProvidedErrorMessage = serverMessage.replace(/[\x00-\x1F\x7F]+/g, " ").trim().slice(0, 420);
          }
          throw new Error(serverMessage || "The form provider did not confirm receipt.");
        }
        if (isDocumentIntake && result.ok !== true) {
          serverProvidedErrorMessage = String(result.error || "The private document store did not confirm that your submission was saved.")
            .replace(/[\x00-\x1F\x7F]+/g, " ").trim().slice(0, 420);
          throw new Error(serverProvidedErrorMessage);
        }

        form.reset();
        const formId = form.id;
        const uploadedCount = Number(result.uploadedFiles || 0);
        const successMessage = isDocumentIntake
          ? "Your document submission has been saved to our private document storage. Reference: " + String(result.reference || "confirmed") + ". " + (uploadedCount ? uploadedCount + " file(s) uploaded. " : "No files were attached. ") + "Our team will review your enquiry and contact you."
          : formId === "bookingForm"
          ? "Your consultation request has been sent. This is not a confirmed appointment; our team will contact you to confirm availability."
          : formId === "careerForm"
            ? "Your expression of interest has been sent. We will contact you if a relevant opportunity is identified."
            : "Thank you. Your enquiry has been sent. Our team will contact you using the details provided.";
        setStatus(status, successMessage, "success", form);
      } catch (error) {
        const message = error && error.name === "AbortError"
          ? "We could not confirm the submission before the upload time limit. Your details and selected files are still in the form; please try again or contact us by phone or WhatsApp."
          : isDocumentIntake && serverProvidedErrorMessage
            ? serverProvidedErrorMessage
            : "We could not confirm receipt of your request. Your details and selected files are still in the form; please try again or use another contact method.";
        setStatus(status, message, "error");
      } finally {
        window.clearTimeout(timeoutId);
        if (isDocumentIntake) {
          const challenge = form.querySelector("#ease-doc-turnstile");
          if (window.turnstile && challenge && challenge.dataset.widgetId) {
            try { window.turnstile.reset(challenge.dataset.widgetId); } catch (_) {}
          }
        }
        sending = false;
        form.removeAttribute("aria-busy");
        if (button) {
          button.disabled = false;
          if (button.tagName === "INPUT") button.value = originalButtonText;
          else button.innerHTML = originalButtonText;
        }
      }
    });
  };

  const init = () => {
    addStyles();
    document.querySelectorAll('form[data-ease-async="true"]').forEach(initForm);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
