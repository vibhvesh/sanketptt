import { quote } from "./cart.js";

export function orderFromForm(fields) {
  const priced = quote({
    plan: fields.plan,
    lines: fields.lines,
    billing: fields.billing,
  });
  return {
    id: "SK-" + Date.now().toString(36).toUpperCase(),
    createdAt: new Date().toISOString(),
    priced,
    customer: {
      name: String(fields.name || "").trim(),
      company: String(fields.company || "").trim(),
      email: String(fields.email || "").trim(),
      phone: String(fields.phone || "").trim(),
      gstin: String(fields.gstin || "").trim(),
      address: String(fields.address || "").trim(),
    },
  };
}

export function orderText(order) {
  const q = order.priced;
  const lines = [
    "Sanket order " + order.id,
    "Plan: " + (q.ok ? q.plan.name : q.error),
  ];
  if (q.ok && q.lines) lines.push("Lines: " + q.lines);
  if (q.ok) {
    lines.push("Billing: " + q.billing);
    if (q.volumeOff) lines.push("Volume discount: " + Math.round(q.volumeOff * 100) + "%");
    if (q.billing === "annual") lines.push("Annual: 2 months free (10 months charged)");
    lines.push("Subtotal: INR " + q.subtotal);
    lines.push(q.taxNote);
  }
  const c = order.customer;
  lines.push("", "Name: " + c.name, "Company: " + c.company, "Email: " + c.email, "Phone: " + c.phone, "GSTIN: " + (c.gstin || "—"), "Address: " + c.address);
  lines.push("", "Online payment is not switched on. Please invoice this order.");
  return lines.join("\n");
}
