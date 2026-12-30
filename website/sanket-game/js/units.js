/** Catalog pack sizes and spoken-unit conversion for shelf pricing. */

export const UNIT_RULES = [
  { re: /^(g|gram|grams|gm|ग्राम|ગ્રામ)$/i, kind: "mass", factor: 1, label: "g" },
  { re: /^(kg|kgs|kilo|kilos|kilogram|kilograms|किलो|किलोग्राम|કિલો|કિલોગ્રામ)$/i, kind: "mass", factor: 1000, label: "kg" },
  { re: /^(ml|millilitre|milliliter|मिलीलीटर|મિલીલીટર)$/i, kind: "volume", factor: 1, label: "ml" },
  { re: /^(l|lt|litre|liter|litres|liters|लीटर|લિટર)$/i, kind: "volume", factor: 1000, label: "litre" },
  { re: /^(packet|packets|pack|packs|pkt|पैकेट|પેકેટ)$/i, kind: "pack", factor: 1, label: "pack" },
  { re: /^(piece|pieces|pc|pcs|item|items|नग|पीस|નંગ|પીસ)$/i, kind: "count", factor: 1, label: "pcs" },
  { re: /^(dozen|dozens|दर्जन|ડઝન)$/i, kind: "dozen", factor: 12, label: "dozen" },
];

const UNIT_TOKEN = /^(g|gram|grams|gm|kg|kgs|kilo|kilos|ml|l|lt|litre|liter|litres|liters|packet|packets|pack|packs|pkt|piece|pieces|pc|pcs|item|items|dozen|dozens)$/i;

export function isUnitToken(token) {
  return UNIT_TOKEN.test(String(token || "").trim());
}

export function matchUnitRule(token) {
  const text = String(token || "").trim();
  if (!text) return null;
  return UNIT_RULES.find((rule) => rule.re.test(text)) || null;
}

export function catalogBase(item) {
  const match = String(item && item.unit || "").toLowerCase().match(/([\d.]+)\s*(kg|g|gm|gram|ml|l|litre|liter|dozen|piece|pack|loaf|bar|bicycle|scooter|bike|car|suv)/);
  if (!match) return { value: 1, kind: "pack", label: String(item && item.unit || "pack") };
  let value = Number(match[1]) || 1;
  const unit = match[2];
  if (unit === "kg") return { value: value * 1000, kind: "mass", label: "g" };
  if (["g", "gm", "gram"].includes(unit)) return { value, kind: "mass", label: "g" };
  if (unit === "ml") return { value, kind: "volume", label: "ml" };
  if (["l", "litre", "liter"].includes(unit)) return { value: value * 1000, kind: "volume", label: "ml" };
  if (unit === "dozen") return { value: value * 12, kind: "count", label: "pcs" };
  if (["piece", "bicycle", "scooter", "bike", "car", "suv"].includes(unit)) return { value, kind: "count", label: "pcs" };
  return { value, kind: "pack", label: unit };
}

export function parseSpokenUnit(unitText) {
  const text = String(unitText || "").trim().toLowerCase();
  if (!text) return null;
  const numbered = text.match(/^([\d.]+)\s*(.+)$/);
  if (numbered) {
    const inner = matchUnitRule(numbered[2]) || catalogUnitFromWord(numbered[2]);
    if (!inner) return null;
    return { ...inner, factor: inner.factor * (Number(numbered[1]) || 1) };
  }
  return matchUnitRule(text) || catalogUnitFromWord(text);
}

function catalogUnitFromWord(word) {
  const text = String(word || "").trim().toLowerCase();
  if (["loaf", "bar"].includes(text)) return { kind: "pack", factor: 1, label: text };
  if (["bicycle", "scooter", "bike", "car", "suv"].includes(text)) return { kind: "count", factor: 1, label: "pcs" };
  return null;
}

function clampPacks(packs) {
  if (!Number.isFinite(packs) || packs <= 0) return 0.001;
  return Math.max(0.001, Math.min(100000, packs));
}

function trimNumber(value) {
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

export function formatBaseAmount(kind, amountBase, fallbackLabel) {
  const amount = Number(amountBase) || 0;
  if (kind === "mass") {
    if (amount >= 1000) return trimNumber(amount / 1000) + " kg";
    return trimNumber(amount) + " g";
  }
  if (kind === "volume") {
    if (amount >= 1000) return trimNumber(amount / 1000) + " litre";
    return trimNumber(amount) + " ml";
  }
  if (kind === "count") return trimNumber(amount) + " pcs";
  return fallbackLabel || trimNumber(amount) + " pack";
}

export function formatSpokenAmount(quantity, unit) {
  const amount = Number(quantity);
  const rule = parseSpokenUnit(unit);
  if (!Number.isFinite(amount) || !rule) return trimNumber(amount || 0) + (unit ? " " + unit : "");
  if (rule.kind === "dozen") return trimNumber(amount) + " dozen";
  if (rule.kind === "pack") return trimNumber(amount) + " " + rule.label + (amount === 1 ? "" : "s");
  if (rule.label === "pcs") return trimNumber(amount) + " pcs";
  return trimNumber(amount) + " " + rule.label;
}

/**
 * Convert a spoken quantity into catalog packs and a billable cost.
 * Carrot is ₹30 per 500 g, so 600 g is 1.2 packs = ₹36.
 */
export function priceSpokenQuantity(item, quantity, unitText) {
  const qty = Number(quantity);
  const amount = Number.isFinite(qty) && qty > 0 ? qty : 1;
  const base = catalogBase(item);
  const spoken = parseSpokenUnit(unitText) || parseSpokenUnit(item.unit) || { kind: base.kind, factor: base.value, label: base.label };
  let packs = amount;
  let amountBase = amount * (spoken.factor || 1);
  let kind = spoken.kind === "dozen" ? "count" : spoken.kind;

  if (spoken.kind === "dozen") {
    amountBase = amount * 12;
    packs = amountBase / (base.kind === "count" ? base.value : 1);
    kind = "count";
  } else if (spoken.kind === base.kind || (spoken.kind === "dozen" && base.kind === "count")) {
    packs = (amount * spoken.factor) / base.value;
    amountBase = amount * spoken.factor;
    kind = base.kind;
  } else if (spoken.kind === "count") {
    packs = base.kind === "count" ? amount / base.value : amount;
    amountBase = base.kind === "count" ? amount : packs * base.value;
    kind = base.kind === "count" ? "count" : base.kind;
  } else if (spoken.kind === "pack") {
    packs = amount;
    amountBase = amount;
    kind = "pack";
  } else {
    packs = amount;
    amountBase = amount * base.value;
    kind = base.kind;
  }

  packs = clampPacks(packs);
  return {
    packs,
    cost: item.price * packs,
    amountBase,
    kind,
    label: formatSpokenAmount(amount, spoken.label === "pcs" ? "pcs" : (parseSpokenUnit(unitText) ? unitText : item.unit)),
  };
}

export function combinePacks(item, packs) {
  const base = catalogBase(item);
  const totalPacks = clampPacks(packs);
  const amountBase = totalPacks * base.value;
  return {
    packs: totalPacks,
    amountBase,
    kind: base.kind,
    label: formatBaseAmount(base.kind, amountBase, trimNumber(totalPacks) + " × " + item.unit),
    cost: item.price * totalPacks,
  };
}
