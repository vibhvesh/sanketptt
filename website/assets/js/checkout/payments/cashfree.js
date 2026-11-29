/** Disabled Cashfree adapter. */
export const id = "cashfree";
export const enabled = false;

export async function createOrder() {
  throw new Error("Cashfree is not enabled.");
}

export async function openCheckout() {
  throw new Error("Cashfree is not enabled.");
}
