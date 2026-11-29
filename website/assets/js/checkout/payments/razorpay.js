/** Disabled Razorpay adapter. Do not call until config.provider is "razorpay" and a server verifies the signature. */
export const id = "razorpay";
export const enabled = false;

export async function createOrder() {
  throw new Error("Razorpay is not enabled.");
}

export async function openCheckout() {
  throw new Error("Razorpay is not enabled.");
}
