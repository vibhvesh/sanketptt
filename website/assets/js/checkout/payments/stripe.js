/** Disabled Stripe adapter. */
export const id = "stripe";
export const enabled = false;

export async function createOrder() {
  throw new Error("Stripe is not enabled.");
}

export async function openCheckout() {
  throw new Error("Stripe is not enabled.");
}
