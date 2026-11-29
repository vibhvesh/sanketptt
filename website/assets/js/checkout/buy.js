import { PLANS, formatINR, quote } from "./cart.js";
import { checkoutConfig } from "./config.js";
import { orderFromForm, orderText } from "./order.js";
import { createOrder, currentProvider } from "./payments/index.js";

const form = document.getElementById("buyForm");
const summary = document.getElementById("summary");
const linesField = document.getElementById("linesField");
const billingField = document.getElementById("billingField");
const fallback = document.getElementById("fallback");
const notice = document.getElementById("payNotice");

function read() {
  const data = new FormData(form);
  return {
    plan: data.get("plan"),
    lines: data.get("lines"),
    billing: data.get("billing"),
    name: data.get("name"),
    company: data.get("company"),
    email: data.get("email"),
    phone: data.get("phone"),
    gstin: data.get("gstin"),
    address: data.get("address"),
  };
}

function paint() {
  const fields = read();
  const plan = PLANS[fields.plan];
  const cloud = fields.plan === "cloud";
  linesField.hidden = !cloud;
  billingField.hidden = !cloud;
  const q = quote(fields);
  if (!q.ok) {
    summary.innerHTML = "<p>" + (plan ? plan.name + " is quoted by sales." : q.error) + "</p>";
    return;
  }
  const bits = ["<h3>" + q.plan.name + "</h3>"];
  if (q.lines) bits.push("<p>" + q.lines + " lines</p>");
  bits.push("<p>" + q.billing + "</p>");
  if (q.volumeOff) bits.push("<p>Volume " + Math.round(q.volumeOff * 100) + "% off</p>");
  if (q.billing === "annual" && q.plan.id === "cloud") bits.push("<p>2 months free · 10 months charged</p>");
  bits.push("<p class='amt'>" + formatINR(q.subtotal) + "</p>");
  bits.push("<p>" + q.taxNote + "</p>");
  summary.innerHTML = bits.join("");
}

function applyQuery() {
  const params = new URLSearchParams(location.search);
  const plan = (params.get("plan") || "cloud").toLowerCase();
  const input = form.querySelector('input[name="plan"][value="' + plan + '"]');
  if (input) input.checked = true;
  const lines = params.get("lines");
  if (lines && form.lines) form.lines.value = String(Math.max(1, Math.floor(Number(lines) || 1)));
  const billing = params.get("billing");
  if (billing) {
    const bill = form.querySelector('input[name="billing"][value="' + billing + '"]');
    if (bill) bill.checked = true;
  }
}

form.addEventListener("input", paint);
form.addEventListener("change", paint);
applyQuery();
paint();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  fallback.hidden = true;
  const order = orderFromForm(read());
  if (!order.priced.ok) {
    notice.textContent = order.priced.error;
    return;
  }
  if (!order.customer.name || !order.customer.email || !order.customer.phone) {
    notice.textContent = "Add your name, email, and phone.";
    return;
  }
  const result = await createOrder(order);
  if (!result.ok && (result.reason === "none" || currentProvider() === "none")) {
    const text = orderText(order);
    const mail = document.getElementById("invoiceMail");
    mail.href = "mailto:" + checkoutConfig.salesEmail + "?subject=" + encodeURIComponent("Sanket invoice request " + order.id) + "&body=" + encodeURIComponent(text);
    document.getElementById("invoicePhone").href = "tel:" + checkoutConfig.salesPhone;
    document.getElementById("invoicePhone").textContent = checkoutConfig.salesPhoneDisplay;
    document.getElementById("invoiceWhatsapp").href = "https://wa.me/919998299023?text=" + encodeURIComponent(text);
    document.getElementById("invoiceText").textContent = text;
    fallback.hidden = false;
    notice.textContent = "Online payment is coming soon. No charge was made.";
    fallback.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  notice.textContent = "The payment step did not open.";
});
