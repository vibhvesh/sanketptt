# Switching on a payment gateway

The Buy page does not charge a card while `provider` in `website/assets/js/checkout/config.js` is `"none"`. The Proceed button then opens a request-invoice fallback: a mailto to akshat@sanketptt.com, plus phone and WhatsApp on +91 99982 99023.

Put only a **public** key in `config.js`. Secret keys, webhooks, and signature checks belong on a server.

## Config

```js
export const checkoutConfig = {
  provider: "razorpay", // or "cashfree" or "stripe"
  publicKeys: { razorpay: "rzp_live_…", cashfree: "", stripe: "pk_live_…" },
};
```

Then set `enabled = true` in the matching file under `payments/` and implement `createOrder` and `openCheckout`. Those functions must call your server. They must not create a paid order from the browser alone.

## Server contract

`POST /api/orders`

Request: the order object from `order.js` (plan, lines, billing, customer, and the quoted subtotal).

Response: `{ "orderId": "…", "amount": 450000, "currency": "INR", "gatewayOrderId": "…", "keyId": "public key" }`

The server recalculates the price with the same rules as `cart.js` and refuses the request if the totals differ. Amount for Razorpay is paise.

`POST /api/payments/verify`

Request: `{ "orderId", "gatewayPaymentId", "gatewayOrderId", "signature" }`

Response: `{ "ok": true }` only after the signature matches. Then the browser may go to `/buy/success/`.

Webhook: the gateway calls your server, not the website. Verify the signature, mark the order paid, and ignore repeats of the same payment id.

## Pages

- `/buy/success/` is shown after `onSuccess`.
- `/buy/failed/` is shown after `onFailure`.

Until that server exists, leave `provider` as `"none"`.
