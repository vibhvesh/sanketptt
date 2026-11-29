/**
 * Plan catalogue for the quote form. This file does not store prices.
 *
 * The amount comes from the server. POST /api/orders accepts the order from
 * order.js (plan, lines, billing, customer) and returns
 * { orderId, amount, currency, gatewayOrderId, keyId }.
 * `amount` is the smallest currency unit (paise for INR). Call
 * applyServerPrice with that response. Do not calculate a total here.
 */

export const PLANS = Object.freeze({
  cloud: { id: "cloud", name: "Cloud", lines: true },
  local20: { id: "local20", name: "Sanket Local 20", lines: true },
  local50: { id: "local50", name: "Sanket Local 50", lines: true },
  aakashvani: { id: "aakashvani", name: "Sanket आकाशवाणी", lines: true },
  dedicated: { id: "dedicated", name: "Dedicated Server", lines: true },
  enterprise: { id: "enterprise", name: "Sanket Enterprise 200", lines: true },
  sdr: { id: "sdr", name: "Sanket SDR", lines: true },
  vaani: { id: "vaani", name: "SanketVaani", lines: true },
});

const BILLING = ["monthly", "annual", "once"];

export function selection(input) {
  const planId = String(input && input.plan || "").toLowerCase();
  const plan = PLANS[planId];
  if (!plan) return { ok: false, error: "Unknown plan." };
  const lines = Math.max(1, Math.min(500, Math.floor(Number(input && input.lines) || 1)));
  const asked = String(input && input.billing || "monthly");
  const billing = BILLING.includes(asked) ? asked : "monthly";
  return { ok: true, plan, lines, billing };
}

/** Keep only an amount the server returned. A client total is ignored. */
export function applyServerPrice(order, response) {
  const amount = response && response.amount;
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0) {
    return { ok: false, error: "The server did not return a price." };
  }
  return {
    ok: true,
    orderId: response.orderId || (order && order.id) || "",
    amount,
    currency: response.currency || "INR",
    gatewayOrderId: response.gatewayOrderId || "",
    keyId: response.keyId || "",
  };
}
