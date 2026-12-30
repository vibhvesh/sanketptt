import { ITEMS, SPOKEN_ALIASES, catalogItemById } from "./catalog.js";
import { correctAndMatchOrder } from "./parse-order.js";
import { UNIT_RULES, catalogBase, isUnitToken, matchUnitRule, priceSpokenQuantity } from "./units.js";

const NUMBER_WORDS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "पांच": 5, "छह": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10, "बीस": 20, "पचास": 50,
  "એક": 1, "બે": 2, "ત્રણ": 3, "ચાર": 4, "પાંચ": 5, "છ": 6, "સાત": 7, "આઠ": 8, "નવ": 9, "દસ": 10, "વીસ": 20, "પચાસ": 50,
};

const UNIT_WORDS = new Set([
  "g", "gram", "grams", "gm", "kg", "kgs", "kilo", "kilos", "kilogram", "kilograms",
  "ml", "l", "lt", "litre", "liter", "litres", "liters", "packet", "packets", "pack", "packs",
  "pkt", "piece", "pieces", "pc", "pcs", "item", "items", "dozen", "dozens", "cagey",
]);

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
  if (isUnitToken(token) || UNIT_WORDS.has(token)) return false;
  const distance = damerauLevenshtein(token, word);
  if (word.length >= 5 && distance <= 1) return true;
  if (word.length >= 6 && distance <= 2) return true;
  return false;
}

function aliasesFor(item) {
  const extra = SPOKEN_ALIASES[item.id] || [];
  return [...new Set([item.id, item.name.toLowerCase(), ...(item.words || []), ...extra].map((value) => String(value).toLowerCase()))];
}

function aliasInText(haystack, alias) {
  if (!alias) return false;
  if (/^[a-z]+$/.test(alias) && alias.length <= 4) {
    return new RegExp("\\b" + alias + "\\b").test(haystack);
  }
  return haystack.includes(alias);
}

function findItem(text) {
  const haystack = String(text || "").toLowerCase();
  let best = null;
  let bestLen = 0;
  for (const item of ITEMS) {
    for (const alias of aliasesFor(item)) {
      if (!alias) continue;
      if (aliasInText(haystack, alias) && alias.length > bestLen) {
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

/** True when the utterance actually names this shelf item or one of its aliases. */
export function utteranceMentionsItem(text, item) {
  if (!item) return false;
  const haystack = normalizeTranscript(text).toLowerCase();
  if (!haystack) return false;
  for (const alias of aliasesFor(item)) {
    if (aliasInText(haystack, alias)) return true;
  }
  const tokens = haystack.match(/[a-z]+|[\u0900-\u097F]+|[\u0A80-\u0AFF]+/g) || [];
  for (const alias of aliasesFor(item)) {
    if (!/^[a-z]+$/.test(alias) || alias.length < 4) continue;
    if (tokens.some((token) => closeEnough(token, alias) || closeEnough(token.replace(/s$/, ""), alias))) {
      return true;
    }
  }
  return false;
}

const ROMAN_NUMBER_WORDS = { ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, be: 2 };

export function normalizeTranscript(text) {
  return String(text || "")
    .replace(/\b20p\b/gi, "2 pcs")
    .replace(/\b(\d+)\s*p\b/gi, "$1 pcs")
    .replace(/\b(cagey|kaygee|kejee|kagee)\b/gi, "kg")
    .replace(/(\d+(?:\.\d+)?)(kgs?|kilograms?|kg|gms?|grams?|g|ml|litres?|liters?|l)\b/gi, "$1 $2")
    .replace(/₹/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when the utterance contains this item's name or alias as written, not a fuzzy guess. */
export function utteranceExplicitlyNamesItem(text, item) {
  if (!item) return false;
  const haystack = normalizeTranscript(text).toLowerCase();
  if (!haystack) return false;
  return aliasesFor(item).some((alias) => aliasInText(haystack, alias));
}

function parseSegment(segment, language) {
  const text = normalizeTranscript(segment).toLowerCase();
  if (!text) return null;
  const item = findItem(text);
  if (!item || !utteranceMentionsItem(text, item)) return null;
  const tokens = text.match(/\d+(?:\.\d+)?|[a-z]+|[\u0900-\u097F]+|[\u0A80-\u0AFF]+/g) || [];
  let amount = null;
  let unit = null;
  let count = null;
  const words = { ...NUMBER_WORDS, ...ROMAN_NUMBER_WORDS };
  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    const number = /^\d/.test(raw) ? Number(raw) : words[raw];
    if (!number || !Number.isFinite(number)) continue;
    const nextUnit = matchUnitRule(tokens[i + 1] || "") || UNIT_RULES.find((rule) => rule.re.test(tokens[i + 1] || ""));
    if (nextUnit) {
      amount = number;
      unit = nextUnit;
      break;
    }
    if (count === null) count = number;
  }
  const base = catalogBase(item);
  let quantity = count === null ? 1 : count;
  let spokenUnit = item.unit;
  if (amount !== null && unit) {
    quantity = amount;
    spokenUnit = unit.label;
  } else if (count !== null && base.kind === "count" && base.value === 12) {
    quantity = count;
    spokenUnit = "pcs";
  } else if (count !== null) {
    quantity = count;
    spokenUnit = base.kind === "count" ? "pcs" : item.unit;
  }
  const priced = priceSpokenQuantity(item, quantity, spokenUnit);
  return {
    id: item.id,
    item,
    q: quantity,
    packs: priced.packs,
    unit: spokenUnit,
    cost: priced.cost,
    amountBase: priced.amountBase,
    kind: priced.kind,
    label: priced.label,
    source: "local",
  };
}

function looksLikeQuantityOnly(segment) {
  const text = normalizeTranscript(segment).toLowerCase();
  if (!text || findItem(text)) return false;
  return /\d/.test(text) || Object.keys(NUMBER_WORDS).some((word) => new RegExp("\\b" + word + "\\b", "i").test(text));
}

function findItemMentions(text) {
  const haystack = String(text || "").toLowerCase();
  const hits = [];
  for (const item of ITEMS) {
    for (const alias of aliasesFor(item)) {
      if (!alias) continue;
      if (/^[a-z]+$/.test(alias) && alias.length <= 4) {
        const re = new RegExp("\\b" + alias + "\\b", "g");
        let match;
        while ((match = re.exec(haystack))) hits.push({ item, alias, start: match.index, end: match.index + alias.length });
      } else {
        let from = 0;
        while (from < haystack.length) {
          const start = haystack.indexOf(alias, from);
          if (start < 0) break;
          hits.push({ item, alias, start, end: start + alias.length });
          from = start + alias.length;
        }
      }
    }
  }
  hits.sort((left, right) => left.start - right.start || right.alias.length - left.alias.length);
  const kept = [];
  for (const hit of hits) {
    if (kept.some((other) => hit.start < other.end && hit.end > other.start)) continue;
    kept.push(hit);
  }
  return kept.sort((left, right) => left.start - right.start);
}

function splitSegmentByItems(segment) {
  const mentions = findItemMentions(segment);
  if (mentions.length <= 1) return [segment];
  const parts = [];
  for (let i = 0; i < mentions.length; i++) {
    const start = i === 0 ? 0 : mentions[i].start;
    const end = i + 1 < mentions.length ? mentions[i + 1].start : segment.length;
    const piece = segment.slice(start, end).trim();
    if (piece) parts.push(piece);
  }
  return parts.length ? parts : [segment];
}

export function splitTranscript(text) {
  const parts = normalizeTranscript(text)
    .split(/\n+|[.!?।]+|[,，]|\band\b|\bthen\b|\baur\b|\bane\b|\bphir\b|और|तथा|फिर|અને|પછી/gi)
    .map((part) => part.trim())
    .filter(Boolean);
  const merged = [];
  let pending = "";
  for (const part of parts) {
    if (looksLikeQuantityOnly(part)) {
      pending = pending ? pending + " " + part : part;
      continue;
    }
    merged.push((pending + " " + part).trim());
    pending = "";
  }
  if (pending) merged.push(pending);
  return merged.flatMap(splitSegmentByItems);
}

/** Local fuzzy / alias matcher used when the AI parser is unavailable. */
export function matchShelfLocally(text, language) {
  const orders = [];
  for (const segment of splitTranscript(text)) {
    const order = parseSegment(segment, language);
    if (order) orders.push(order);
  }
  return orders.filter((order) => utteranceMentionsItem(text, order.item));
}

export function keepMentionedOrders(text, orders) {
  return (orders || []).filter((order) => utteranceMentionsItem(text, order && order.item));
}

function fillMissingNamedItems(transcript, serverOrders, language) {
  const seen = new Set((serverOrders || []).map((order) => order.id || (order.item && order.item.id)));
  const missing = [];
  for (const order of matchShelfLocally(transcript, language)) {
    const id = order.id || (order.item && order.item.id);
    if (!id || seen.has(id)) continue;
    if (!utteranceExplicitlyNamesItem(transcript, order.item)) continue;
    missing.push(order);
    seen.add(id);
  }
  return (serverOrders || []).concat(missing);
}

/**
 * Server parse-order results are preferred. If the utterance clearly names
 * shelf items the server missed, add only those explicitly named items.
 * Local matching is the fallback when the server fails or returns nothing.
 */
export async function resolveOrders(text, language) {
  const transcript = String(text || "").trim();
  try {
    const ai = await correctAndMatchOrder(transcript, language);
    const mentioned = keepMentionedOrders(transcript + " " + (ai.correctedText || ""), ai.orders);
    if (mentioned.length) {
      return {
        correctedText: ai.correctedText,
        orders: fillMissingNamedItems(transcript, mentioned, language),
        source: "ai",
      };
    }
  } catch (error) {
    const local = matchShelfLocally(transcript, language);
    return {
      correctedText: transcript,
      orders: local,
      source: "local",
      error: error && error.message ? error.message : String(error),
    };
  }
  const local = matchShelfLocally(transcript, language);
  return {
    correctedText: transcript,
    orders: local,
    source: "local",
  };
}

export function shelfItem(id) {
  return catalogItemById(id);
}
