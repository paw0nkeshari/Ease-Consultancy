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

  const setStatus = (node, message, state) => {
    node.textContent = message;
    node.dataset.state = state || "info";
    node.hidden = false;
    if (state === "success" || state === "error") {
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
        setStatus(status, "Thank you. Your request has been received.", "success");
        return;
      }

      const endpoint = form.getAttribute("action");
      if (!endpoint || !/^https:\/\/formspree\.io\/f\//i.test(endpoint)) {
        setStatus(status, "The form is not configured correctly. Please contact us by phone or WhatsApp.", "error");
        return;
      }

      sending = true;
      form.setAttribute("aria-busy", "true");
      if (button) {
        button.disabled = true;
        if (button.tagName === "INPUT") button.value = "Sending…";
        else button.textContent = "Sending…";
      }
      setStatus(status, "Submitting your request securely…", "info");

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 28000);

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
            : "";
          throw new Error(serverMessage || "The form provider did not confirm receipt.");
        }

        form.reset();
        const formId = form.id;
        const successMessage = form.dataset.easeFormType === "document-intake"
          ? "Your document submission has been received. Our team will review the enquiry and contact you about the next steps."
          : formId === "bookingForm"
          ? "Your consultation request has been sent. This is not a confirmed appointment; our team will contact you to confirm availability."
          : formId === "careerForm"
            ? "Your expression of interest has been sent. We will contact you if a relevant opportunity is identified."
            : "Thank you. Your enquiry has been sent. Our team will contact you using the details provided.";
        setStatus(status, successMessage, "success");
      } catch (error) {
        const message = error && error.name === "AbortError"
          ? "We could not confirm the submission within 20 seconds. Your details are still in the form; please try again or contact us by phone or WhatsApp."
          : "We could not confirm receipt of your request. Your details are still in the form; please try again or use another contact method.";
        setStatus(status, message, "error");
      } finally {
        window.clearTimeout(timeoutId);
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
