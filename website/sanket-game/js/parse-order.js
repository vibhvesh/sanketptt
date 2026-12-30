import { ITEMS, catalogItemById, catalogPayload } from "./catalog.js";
import { PARSE_TIMEOUT_MS, parseOrderUrl, timeoutSignal } from "./config.js";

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
  return ITEMS.find((item) => item.id === lower || item.name.toLowerCase() === lower) || null;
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
  return {
    id: item.id,
    item,
    q: quantity,
    packs: quantity,
    unit,
    cost: item.price * quantity,
    label: quantity + " " + unit,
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
