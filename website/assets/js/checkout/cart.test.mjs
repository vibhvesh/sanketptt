import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyServerPrice, selection } from "./cart.js";
import { orderFromForm, orderText } from "./order.js";

const src = readFileSync(new URL("./cart.js", import.meta.url), "utf8");
assert.equal(src.includes(String.fromCharCode(0x20b9)), false);
assert.equal(/450|35000|55000|lakh|% off|months free/.test(src), false);

const ten = selection({ plan: "cloud", lines: 10, billing: "monthly" });
assert.equal(ten.ok, true);
assert.equal(ten.plan.id, "cloud");
assert.equal(ten.lines, 10);
assert.equal(ten.billing, "monthly");
assert.equal("subtotal" in ten, false);
assert.equal("amount" in ten, false);

const thirty = selection({ plan: "cloud", lines: 30, billing: "annual" });
assert.equal(thirty.lines, 30);
assert.equal(thirty.billing, "annual");

const oneTwenty = selection({ plan: "cloud", lines: 120, billing: "monthly" });
assert.equal(oneTwenty.lines, 120);
assert.equal(oneTwenty.billing, "monthly");

assert.equal(selection({ plan: "local20", lines: 3, billing: "once" }).plan.name, "Sanket Local 20");
assert.equal(selection({ plan: "dedicated", lines: 100 }).ok, true);
assert.equal(selection({ plan: "nope" }).ok, false);
assert.equal(selection({ plan: "cloud", lines: 0 }).lines, 1);
assert.equal(selection({ plan: "cloud", billing: "weekly" }).billing, "monthly");

const order = orderFromForm({
  plan: "cloud",
  lines: 10,
  billing: "monthly",
  name: "A",
  email: "a@example.com",
  phone: "9998299023",
});
const text = orderText(order);
assert.equal(text.includes(String.fromCharCode(0x20b9)), false);
assert.equal(text.includes("INR"), false);
assert.equal(text.includes("Subtotal"), false);
assert.match(text, /Plan: Cloud/);
assert.match(text, /Lines or users: 10/);
assert.match(text, /does not include a price/);

const priced = applyServerPrice(order, { orderId: "srv-1", amount: 100, currency: "INR", gatewayOrderId: "gw" });
assert.equal(priced.ok, true);
assert.equal(priced.amount, 100);
assert.equal(applyServerPrice(order, { amount: 10.5 }).ok, false);
assert.equal(applyServerPrice(order, { amount: order.choice.lines }).amount, 10);

console.log("cart ok", { lines: ten.lines, billing: thirty.billing, count: oneTwenty.lines });
