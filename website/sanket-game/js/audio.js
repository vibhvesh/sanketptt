const TARGET_RATE = 16000;

function pickMimeType() {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export async function blobToWav(blob) {
  const context = new AudioContext();
  try {
    if (context.state === "suspended") await context.resume();
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const samples = Math.ceil(decoded.duration * TARGET_RATE);
    const source = decoded.getChannelData(0);
    const resampled = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const position = (i * decoded.sampleRate) / TARGET_RATE;
      const left = Math.floor(position);
      const frac = position - left;
      const a = source[left] || 0;
      const b = source[Math.min(left + 1, source.length - 1)] || 0;
      resampled[i] = a * (1 - frac) + b * frac;
    }
    const buffer = new ArrayBuffer(44 + samples * 2);
    const view = new DataView(buffer);
    const writeString = (offset, text) => {
      for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
    };
    writeString(0, "RIFF");
    view.setUint32(4, 36 + samples * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, TARGET_RATE, true);
    view.setUint32(28, TARGET_RATE * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, samples * 2, true);
    for (let i = 0; i < samples; i++) {
      const sample = Math.max(-1, Math.min(1, resampled[i]));
      view.setInt16(44 + i * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
    }
    return new Blob([buffer], { type: "audio/wav" });
  } finally {
    await context.close();
  }
}

export function createRecorder() {
  let stream = null;
  let recorder = null;
  let chunks = [];
  let started = false;
  let stopRequested = false;

  async function start() {
    stopRequested = false;
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });
    if (stopRequested) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
      throw new Error("Recording cancelled");
    }
    chunks = [];
    const mimeType = pickMimeType();
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size) chunks.push(event.data);
    };
    recorder.start(250);
    started = true;
  }

  function stop() {
    stopRequested = true;
    return new Promise((resolve, reject) => {
      if (!recorder || recorder.state === "inactive") {
        cleanup();
        reject(new Error("Recording was too short"));
        return;
      }
      recorder.onstop = async () => {
        try {
          if (!chunks.length) throw new Error("No audio was captured");
          const raw = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
          const wav = await blobToWav(raw);
          resolve(wav);
        } catch (error) {
          reject(error);
        } finally {
          cleanup();
        }
      };
      recorder.stop();
    });
  }

  function cleanup() {
    started = false;
    if (stream) stream.getTracks().forEach((track) => track.stop());
    stream = null;
    recorder = null;
    chunks = [];
  }

  return {
    start,
    stop,
    get recording() {
      return started;
    },
  };
}
