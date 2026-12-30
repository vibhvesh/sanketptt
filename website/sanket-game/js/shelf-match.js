import { ITEMS, SPOKEN_ALIASES, catalogItemById } from "./catalog.js";
import { correctAndMatchOrder } from "./parse-order.js";

const NUMBER_WORDS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "पांच": 5, "छह": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10, "बीस": 20, "पचास": 50,
  "એક": 1, "બે": 2, "ત્રણ": 3, "ચાર": 4, "પાંચ": 5, "છ": 6, "સાત": 7, "આઠ": 8, "નવ": 9, "દસ": 10, "વીસ": 20, "પચાસ": 50,
};

const UNIT_RULES = [
  { re: /^(g|gram|grams|gm|ग्राम|ગ્રામ)$/i, kind: "mass", factor: 1, label: "g" },
  { re: /^(kg|kgs|kilo|kilos|kilogram|kilograms|किलो|किलोग्राम|કિલો|કિલોગ્રામ)$/i, kind: "mass", factor: 1000, label: "kg" },
  { re: /^(ml|millilitre|milliliter|मिलीलीटर|મિલીલીટર)$/i, kind: "volume", factor: 1, label: "ml" },
  { re: /^(l|lt|litre|liter|litres|liters|लीटर|લિટર)$/i, kind: "volume", factor: 1000, label: "litre" },
  { re: /^(packet|packets|pack|packs|pkt|पैकेट|પેકેટ)$/i, kind: "pack", factor: 1, label: "pack" },
  { re: /^(piece|pieces|pc|pcs|item|items|नग|पीस|નંગ|પીસ)$/i, kind: "count", factor: 1, label: "pcs" },
  { re: /^(dozen|dozens|दर्जन|ડઝન)$/i, kind: "dozen", factor: 1, label: "dozen" },
];

function damerauLevenshtein(a, b) {
  const left = String(a || "");
  const right = String(b || "");
  if (left === right) return 0;
  const rows = left.length + 1;
  const cols = right.length + 1;
  const dist = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 0; i < rows; i++) dist[i][0] = i;
  for (let j = 0; j < cols; j++) dist[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(
        dist[i - 1][j] + 1,
        dist[i][j - 1] + 1,
        dist[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        dist[i][j] = Math.min(dist[i][j], dist[i - 2][j - 2] + 1);
      }
    }
  }
  return dist[left.length][right.length];
}

function closeEnough(token, word) {
  if (!token || !word) return false;
  if (token === word) return true;
  const distance = damerauLevenshtein(token, word);
  if (word.length >= 5 && distance <= 1) return true;
  if (word.length >= 6 && distance <= 2) return true;
  return false;
}

function aliasesFor(item) {
  const extra = SPOKEN_ALIASES[item.id] || [];
  return [...new Set([item.id, item.name.toLowerCase(), ...(item.words || []), ...extra].map((value) => String(value).toLowerCase()))];
}

function findItem(text) {
  const haystack = String(text || "").toLowerCase();
  let best = null;
  let bestLen = 0;
  for (const item of ITEMS) {
    for (const alias of aliasesFor(item)) {
      if (!alias) continue;
      if (haystack.includes(alias) && alias.length > bestLen) {
        best = item;
        bestLen = alias.length;
      }
    }
  }
  if (best) return best;
  const tokens = haystack.match(/[a-z]+|[\u0900-\u097F]+|[\u0A80-\u0AFF]+/g) || [];
  for (const item of ITEMS) {
    for (const alias of aliasesFor(item)) {
      if (!/^[a-z]+$/.test(alias) || alias.length < 4) continue;
      if (tokens.some((token) => closeEnough(token, alias) || closeEnough(token.replace(/s$/, ""), alias))) {
        return item;
      }
    }
  }
  return null;
}

function catalogBase(item) {
  const match = String(item.unit || "").toLowerCase().match(/([\d.]+)\s*(kg|g|gm|gram|ml|l|litre|liter|dozen|piece|pack|loaf|bar|bicycle|scooter|bike|car|suv)/);
  if (!match) return { value: 1, kind: "pack" };
  let value = Number(match[1]) || 1;
  const unit = match[2];
  if (unit === "kg") return { value: value * 1000, kind: "mass" };
  if (["g", "gm", "gram"].includes(unit)) return { value, kind: "mass" };
  if (unit === "ml") return { value, kind: "volume" };
  if (["l", "litre", "liter"].includes(unit)) return { value: value * 1000, kind: "volume" };
  if (unit === "dozen") return { value: value * 12, kind: "count" };
  if (["piece", "bicycle", "scooter", "bike", "car", "suv"].includes(unit)) return { value, kind: "count" };
  return { value, kind: "pack" };
}

const ROMAN_NUMBER_WORDS = { ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, be: 2 };

function parseSegment(segment, language) {
  const text = String(segment || "").toLowerCase().replace(/[₹,]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const item = findItem(text);
  if (!item) return null;
  const tokens = text.match(/\d+(?:\.\d+)?|[a-z]+|[\u0900-\u097F]+|[\u0A80-\u0AFF]+/g) || [];
  let amount = null;
  let unit = null;
  let count = null;
  const words = language === "hi" || language === "gu" ? { ...NUMBER_WORDS, ...ROMAN_NUMBER_WORDS } : NUMBER_WORDS;
  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    const number = /^\d/.test(raw) ? Number(raw) : words[raw];
    if (!number || !Number.isFinite(number)) continue;
    const nextUnit = UNIT_RULES.find((rule) => rule.re.test(tokens[i + 1] || ""));
    if (nextUnit) {
      amount = number;
      unit = nextUnit;
      break;
    }
    if (count === null) count = number;
  }
  const base = catalogBase(item);
  let packs = count === null ? 1 : count;
  let label = packs + " × " + item.unit;
  if (amount !== null && unit) {
    if (unit.kind === "pack") {
      packs = amount;
      label = amount + " " + unit.label + (amount === 1 ? "" : "s");
    } else if (unit.kind === "dozen") {
      packs = (amount * 12) / (base.kind === "count" ? base.value : 1);
      label = amount + " dozen";
    } else if (unit.kind === base.kind) {
      packs = (amount * unit.factor) / base.value;
      label = amount + " " + unit.label;
    } else if (unit.kind === "count") {
      packs = amount / (base.kind === "count" ? base.value : 1);
      label = amount + " pcs";
    } else {
      packs = amount;
      label = amount + " " + unit.label;
    }
  } else if (count !== null && base.kind === "count" && base.value === 12) {
    packs = count / 12;
    label = count + " pcs";
  }
  packs = Math.max(0.001, Math.min(100000, packs));
  return {
    id: item.id,
    item,
    q: packs,
    packs,
    unit: item.unit,
    cost: item.price * packs,
    label,
    source: "local",
  };
}

export function splitTranscript(text) {
  return String(text || "")
    .split(/\n+|[.!?।]+|[,，]|\band\b|\bthen\b|\baur\b|\bane\b|और|तथा|फिर|અને|પછી/gi)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Local fuzzy / alias matcher used when the AI parser is unavailable. */
export function matchShelfLocally(text, language) {
  const orders = [];
  for (const segment of splitTranscript(text)) {
    const order = parseSegment(segment, language);
    if (order) orders.push(order);
  }
  return orders;
}

export function mergeOrders(primary, fallback) {
  const merged = (primary || []).slice();
  const seen = new Set(merged.map((order) => order.id || (order.item && order.item.id)));
  for (const order of fallback || []) {
    const id = order && (order.id || (order.item && order.item.id));
    if (!id || seen.has(id)) continue;
    merged.push(order);
    seen.add(id);
  }
  return merged;
}

/**
 * Prefer the server AI correction, then fill gaps with the local shelf matcher.
 */
export async function resolveOrders(text, language) {
  const local = matchShelfLocally(text, language);
  try {
    const ai = await correctAndMatchOrder(text, language);
    return {
      correctedText: ai.correctedText,
      orders: mergeOrders(ai.orders, local),
      source: "ai",
    };
  } catch (error) {
    return {
      correctedText: String(text || "").trim(),
      orders: local,
      source: "local",
      error: error && error.message ? error.message : String(error),
    };
  }
}

export function shelfItem(id) {
  return catalogItemById(id);
}
