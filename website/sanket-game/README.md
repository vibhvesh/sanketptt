# Prisha Shopper — Market Rush

Prisha Shopper is a voice-shopping game in the Sanket website.

Live web game: https://vibhvesh.github.io/sanketptt/sanket-game/

## Voice path

1. Hold-to-talk records audio and converts it to mono 16 kHz WAV (`js/audio.js`).
2. The WAV is posted to Sanket Transcribe at `https://stlu-001.sanketptt.com/api/transcribe` (`js/transcribe.js`). The game does not use OpenAI, browser SpeechRecognition, or any other speech service.
3. The raw transcript is sent to `https://stlu-001.sanketptt.com/api/parse-order` with the current shelf list (`js/parse-order.js`). That server step corrects misheard words and maps them to shelf products.
4. If the parser fails or returns nothing usable, `js/shelf-match.js` falls back to local alias and fuzzy matching. Long orders are split on commas, `and`, `aur`, `phir`, and Hindi `और`. If the server returns some items but the utterance clearly names others it missed, the client adds only those explicitly named missing items.
5. Prices convert spoken units onto the catalog pack (`js/units.js`). 600 g of a 500 g item is billed as 1.2 packs, and repeated lines for the same product are shown as one combined quantity.

The transcript and matched items are shown as soon as the player releases the talk button. Checkout reuses those results.

No provider API keys are stored in the GitHub Pages client. Provider selection and any LLM key stay on the Sanket server.

## Server-side requirements

The browser expects these endpoints on `https://stlu-001.sanketptt.com`:

- `POST /api/transcribe` with raw `audio/wav`, optional `?language=` and `X-Sanket-Language`. Response JSON must include `text`.
- `POST /api/parse-order` with JSON `{ text, language, items, products }`. `items` is a list of catalog names. `products` is extra context: `{ id, name, unit, aliases }`. Response JSON should include `orders: [{ item, quantity, unit }]` and may also include `id` / `correctedText`.
- CORS must allow origins `https://vibhvesh.github.io` and `https://sanketptt.com`, and headers `Content-Type`, `X-Sanket-Language`.

If Gujarati speech or a long shelf list returns an empty `orders` array, the game uses the local matcher. Improving that parser is a server change, not a client key.

The live parser is already deployed on the STLU VPS at `/opt/parse-order` and uses local Ollama `qwen2.5:1.5b`. Proposed server fixes for shelf-aware prompting, misspellings, the `idx_after` crash, and timeouts are in `backend/parse-order/`.

## Session-only game history

Completed games are stored in the browser's `sessionStorage`, scoped to the current tab session. History is not sent to a game database.
