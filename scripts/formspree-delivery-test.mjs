const endpoint = "https://formspree.io/f/mdenravb";
const form = new FormData();

form.set("_subject", "[TEST] Ease Consultancy Formspree delivery verification");
form.set("_next", "https://easeconsultancy.in/thank-you.html?type=contact");
form.set("source_page", "automated-formspree-delivery-test");
form.set("form_type", "Authorised production delivery test");
form.set("name", "Ease Consultancy QA Test");
form.set("email", "test@example.com");
form.set("phone", "");
form.set("service_interest", "");
form.set("message", "This is an authorised automated test of the production Formspree contact endpoint. It is not a customer enquiry and requires no follow-up. Please ignore this message.");
form.set("_gotcha", "");

const response = await fetch(endpoint, {
  method: "POST",
  body: form,
  headers: { Accept: "application/json" },
  signal: AbortSignal.timeout(20000)
});
const payload = await response.json().catch(() => ({}));

console.log("Formspree production test HTTP status:", response.status);
console.log("Formspree accepted submission:", response.ok && payload.ok !== false);
if (!response.ok || payload.ok === false) {
  console.error("Formspree test was rejected. Response keys:", Object.keys(payload));
  process.exitCode = 1;
}
