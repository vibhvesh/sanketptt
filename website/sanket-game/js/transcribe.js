import { TRANSCRIBE_TIMEOUT_MS, timeoutSignal, transcribeUrl } from "./config.js";

/**
 * Send one WAV clip to the Sanket stlu-001 server.
 * This is the only transcription path used by Prisha Shopper.
 */
export async function transcribeWav(blob, language) {
  if (!blob) throw new Error("No audio to transcribe");
  const headers = { "Content-Type": "audio/wav" };
  const code = String(language || "").trim();
  if (code) headers["X-Sanket-Language"] = code;
  let response;
  try {
    response = await fetch(transcribeUrl(code), {
      method: "POST",
      headers,
      body: blob,
      signal: timeoutSignal(TRANSCRIBE_TIMEOUT_MS),
    });
  } catch (error) {
    if (error && error.name === "AbortError") throw new Error("Transcription timed out");
    throw new Error("Could not reach the Sanket transcription server");
  }
  if (!response.ok) throw new Error("Transcription server HTTP " + response.status);
  const data = await response.json();
  return {
    text: String((data && data.text) || "").trim(),
    language: String((data && data.language) || code || ""),
    duration: data && data.duration != null ? data.duration : null,
  };
}
