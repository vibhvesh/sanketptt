import { checkoutConfig } from "../config.js";
import * as razorpay from "./razorpay.js";
import * as cashfree from "./cashfree.js";
import * as stripe from "./stripe.js";

const adapters = { razorpay, cashfree, stripe };

export function currentProvider() {
  return checkoutConfig.provider || "none";
}

function adapter() {
  const name = currentProvider();
  const found = adapters[name];
  if (!found || !found.enabled) return null;
  return found;
}

export async function createOrder(order) {
  const found = adapter();
  if (!found) return { ok: false, reason: "none", order };
  return found.createOrder(order);
}

export async function openCheckout(session) {
  const found = adapter();
  if (!found) return { ok: false, reason: "none" };
  return found.openCheckout(session);
}

export function onSuccess(result) {
  const url = new URL("../buy/success/", location.href);
  if (result && result.orderId) url.searchParams.set("order", result.orderId);
  location.href = url.pathname + url.search;
}

export function onFailure(result) {
  const url = new URL("../buy/failed/", location.href);
  if (result && result.orderId) url.searchParams.set("order", result.orderId);
  location.href = url.pathname + url.search;
}
