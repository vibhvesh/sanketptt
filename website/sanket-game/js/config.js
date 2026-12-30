/** Sanket transcription and order-parser hosts. No third-party speech APIs. */
export const TRANSCRIBE_SERVER = "https://stlu-001.sanketptt.com";
export const TRANSCRIBE_PATH = "/api/transcribe";
export const PARSE_ORDER_PATH = "/api/parse-order";
export const TRANSCRIBE_TIMEOUT_MS = 45000;
export const PARSE_TIMEOUT_MS = 20000; // Must stay above nginx's 15 s proxy timeout.
export const HISTORY_KEY = "sanket_prisha_shopper_history_v1";

export function transcribeUrl(language) {
  const url = new URL(TRANSCRIBE_PATH, TRANSCRIBE_SERVER);
  const code = String(language || "").trim();
  if (code && code !== "auto") url.searchParams.set("language", code);
  return url.toString();
}

export function parseOrderUrl() {
  return new URL(PARSE_ORDER_PATH, TRANSCRIBE_SERVER).toString();
}

export function timeoutSignal(ms) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}
