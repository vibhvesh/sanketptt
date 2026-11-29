import { selection } from "./cart.js";

export function orderFromForm(fields) {
  const choice = selection({
    plan: fields.plan,
    lines: fields.lines,
    billing: fields.billing,
  });
  return {
    id: "SK-" + Date.now().toString(36).toUpperCase(),
    createdAt: new Date().toISOString(),
    choice,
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
  const choice = order.choice;
  const lines = ["Sanket quote " + order.id];
  if (!choice.ok) {
    lines.push(choice.error);
  } else {
    lines.push("Plan: " + choice.plan.name);
    lines.push("Lines or users: " + choice.lines);
    lines.push("Billing preference: " + choice.billing);
  }
  const c = order.customer;
  lines.push(
    "",
    "Name: " + c.name,
    "Company: " + c.company,
    "Email: " + c.email,
    "Phone: " + c.phone,
    "GSTIN: " + (c.gstin || "—"),
    "Address: " + c.address,
    "",
    "Please send a quote. This request does not include a price.",
  );
  return lines.join("\n");
}
