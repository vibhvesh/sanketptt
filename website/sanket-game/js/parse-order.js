import { ITEMS, catalogItemById, catalogPayload } from "./catalog.js";
import { PARSE_TIMEOUT_MS, parseOrderUrl, timeoutSignal } from "./config.js";
import { priceSpokenQuantity } from "./units.js";

function lookupShelfItem(row) {
  if (!row || typeof row !== "object") return null;
  const id = String(row.id || row.productId || row.product_id || "").trim();
  if (id) {
    const byId = catalogItemById(id);
    if (byId) return byId;
  }
  const name = String(row.item || row.name || row.product || "").trim();
  if (!name) return null;
  const exact = ITEMS.find((item) => item.name === name);
  if (exact) return exact;
  const lower = name.toLowerCase();
  const byIdOrName = ITEMS.find((item) => item.id === lower || item.name.toLowerCase() === lower);
  if (byIdOrName) return byIdOrName;
  return ITEMS.find((item) => {
    const tokens = [item.id, item.name.toLowerCase(), ...(item.words || [])];
    return tokens.some((token) => token.length >= 4 && damerauClose(lower, token));
  }) || null;
}

function damerauClose(left, right) {
  if (left === right) return true;
  if (Math.abs(left.length - right.length) > 2) return false;
  const a = left;
  const b = right;
  const dist = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dist[i][0] = i;
  for (let j = 0; j <= b.length; j++) dist[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(dist[i - 1][j] + 1, dist[i][j - 1] + 1, dist[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dist[i][j] = Math.min(dist[i][j], dist[i - 2][j - 2] + 1);
      }
    }
  }
  return dist[a.length][b.length] <= (Math.max(a.length, b.length) >= 6 ? 2 : 1);
}

function normalizeQuantity(value) {
  const quantity = Number(value);
  if (!Number.isFinite(quantity) || quantity <= 0) return 1;
  return Math.max(0.001, Math.min(100000, quantity));
}

/** Turn a parse-order row into a shelf match with a product id. */
export function orderFromServerRow(row) {
  const item = lookupShelfItem(row);
  if (!item) return null;
  const quantity = normalizeQuantity(row.quantity != null ? row.quantity : row.q);
  const unit = String(row.unit || item.unit).trim() || item.unit;
  const priced = priceSpokenQuantity(item, quantity, unit);
  return {
    id: item.id,
    item,
    q: quantity,
    packs: priced.packs,
    unit,
    cost: priced.cost,
    amountBase: priced.amountBase,
    kind: priced.kind,
    label: priced.label,
    source: "ai",
  };
}

/**
 * Ask the Sanket server to correct the transcript and map it onto the shelf.
 * The live /api/parse-order endpoint already runs that AI step. No API key is
 * sent from the browser.
 */
export async function correctAndMatchOrder(text, language) {
  const transcript = String(text || "").trim();
  if (!transcript) throw new Error("Empty transcript");
  const products = catalogPayload();
  let response;
  try {
    response = await fetch(parseOrderUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: transcript,
        language: language || "en",
        items: products.map((product) => product.name),
        products,
      }),
      signal: timeoutSignal(PARSE_TIMEOUT_MS),
    });
  } catch (error) {
    if (error && error.name === "AbortError") throw new Error("Order parser timed out");
    throw new Error("Could not reach the Sanket order parser");
  }
  if (!response.ok) throw new Error("Parse server HTTP " + response.status);
  const data = await response.json();
  const rows = Array.isArray(data && data.orders) ? data.orders : [];
  const orders = rows.map(orderFromServerRow).filter(Boolean);
  if (!orders.length) throw new Error("Parse server returned no orders");
  return {
    correctedText: String((data && (data.correctedText || data.corrected_text || data.text)) || transcript).trim(),
    orders,
  };
}
