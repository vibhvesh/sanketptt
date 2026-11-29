/** Published Sanket prices. Integer rupees. No tax is included. */

export const PLANS = Object.freeze({
  cloud: { id: "cloud", name: "Cloud", unit: "line", buyable: true, billing: ["monthly", "annual"] },
  local20: { id: "local20", name: "Sanket Local 20", buyable: true, billing: ["annual"] },
  local50: { id: "local50", name: "Sanket Local 50", buyable: true, billing: ["once"] },
  aakashvani: { id: "aakashvani", name: "Sanket आकाशवाणी", buyable: true, billing: ["once"] },
  dedicated: { id: "dedicated", name: "Dedicated Server", buyable: false },
  enterprise: { id: "enterprise", name: "Sanket Enterprise 200", buyable: false },
  sdr: { id: "sdr", name: "Sanket SDR", buyable: false },
  vaani: { id: "vaani", name: "SanketVaani", buyable: false },
});

const CLOUD_MONTHLY = 450;

export function volumeOff(lines) {
  const n = Number(lines) || 0;
  if (n >= 100) return 0.15;
  if (n >= 25) return 0.1;
  return 0;
}

function rupees(amount) {
  return Math.round(amount);
}

/**
 * Quote a buyable plan.
 * Cloud monthly = lines × 450, then 10% off at 25+ lines or 15% off at 100+.
 * Cloud annual charges 10 months (2 months free) after that discount.
 */
export function quote(input) {
  const planId = String(input && input.plan || "").toLowerCase();
  const plan = PLANS[planId];
  if (!plan) return { ok: false, error: "Unknown plan." };
  if (!plan.buyable) return { ok: false, error: "This plan is quoted by sales.", plan };
  const lines = Math.max(1, Math.floor(Number(input.lines) || 1));
  let billing = input.billing || plan.billing[0];
  if (!plan.billing.includes(billing)) billing = plan.billing[0];
  const off = planId === "cloud" ? volumeOff(lines) : 0;
  let subtotal = 0;
  let months = 1;
  if (planId === "cloud") {
    const monthly = CLOUD_MONTHLY * lines;
    const discounted = monthly * (1 - off);
    months = billing === "annual" ? 10 : 1;
    subtotal = rupees(discounted * months);
  } else if (planId === "local20") {
    billing = "annual";
    subtotal = 35000;
  } else if (planId === "local50") {
    billing = "once";
    subtotal = 55000;
  } else if (planId === "aakashvani") {
    billing = "once";
    subtotal = 35000;
  }
  return {
    ok: true,
    plan,
    lines: planId === "cloud" ? lines : null,
    billing,
    volumeOff: off,
    months,
    subtotal,
    taxNote: "Taxes as applicable",
    currency: "INR",
  };
}

export function formatINR(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN");
}
