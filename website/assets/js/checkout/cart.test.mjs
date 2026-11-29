import assert from "node:assert/strict";
import { quote } from "./cart.js";

const ten = quote({ plan: "cloud", lines: 10, billing: "monthly" });
assert.equal(ten.ok, true);
assert.equal(ten.subtotal, 4500);
assert.equal(ten.volumeOff, 0);

const thirty = quote({ plan: "cloud", lines: 30, billing: "annual" });
assert.equal(thirty.volumeOff, 0.1);
assert.equal(thirty.months, 10);
assert.equal(thirty.subtotal, 121500);

const oneTwenty = quote({ plan: "cloud", lines: 120, billing: "monthly" });
assert.equal(oneTwenty.volumeOff, 0.15);
assert.equal(oneTwenty.subtotal, 45900);

assert.equal(quote({ plan: "local20" }).subtotal, 35000);
assert.equal(quote({ plan: "local50" }).subtotal, 55000);
assert.equal(quote({ plan: "aakashvani" }).subtotal, 35000);
assert.equal(quote({ plan: "dedicated" }).ok, false);

console.log("cart ok", { ten: ten.subtotal, thirtyAnnual: thirty.subtotal, oneTwenty: oneTwenty.subtotal });
