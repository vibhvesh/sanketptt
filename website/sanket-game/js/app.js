import { CATEGORIES, ITEMS } from "./catalog.js";
import { HISTORY_KEY } from "./config.js";
import { createRecorder } from "./audio.js";
import { transcribeWav } from "./transcribe.js";
import { resolveOrders } from "./shelf-match.js";
import { gameItemName, gameT } from "./language.js";
import { combinePacks } from "./units.js";

const $ = (id) => document.getElementById(id);
const money = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const show = (id) => { $(id).hidden = false; };
const hide = (id) => { $(id).hidden = true; };

let BUDGET = 1500;
let GAME_LANGUAGE = "en";
let player = "";
let clips = [];
let recorder = createRecorder();
let recording = false;
let holdActive = false;
let stopping = false;
let busy = false;
let selected = {};
let page = 0;
let lastReportData = null;

function getHistory() {
  try { return JSON.parse(sessionStorage.getItem(HISTORY_KEY) || "[]"); }
  catch { return []; }
}

function saveHistory(entry) {
  try {
    const history = getHistory();
    history.unshift(entry);
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
    return true;
  } catch {
    return false;
  }
}

function selectedTotal() {
  return ITEMS.reduce((sum, item) => sum + item.price * (selected[item.id] || 0), 0);
}

function setFeedback(text) {
  $("voiceFeedback").textContent = text;
}

function renderVoiceOrders() {
  const box = $("voiceOrders");
  if (!box) return;
  if (!clips.length) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.hidden = false;
  box.innerHTML = clips.map((clip, index) => {
    const transcript = clip.error
      ? "Could not transcribe: " + clip.error
      : (clip.correctedText || clip.text || (clip.pending ? "Writing down your order…" : "No speech"));
    const matches = (clip.orders || []).map((order) => order.item.name + " · " + order.label).join(", ");
    return '<article class="voice-order"><b>Voice order ' + (index + 1) + "</b><p>" + transcript + "</p>" +
      (matches ? "<small>" + matches + "</small>" : "<small>No shelf item matched yet</small>") + "</article>";
  }).join("");
}

function updateBudget(extra = 0) {
  const total = selectedTotal() + extra;
  const percent = Math.min(100, (total / BUDGET) * 100);
  const box = $("budgetBox");
  $("budgetValue").textContent = money(total) + " / " + money(BUDGET);
  $("budgetFill").style.width = percent + "%";
  box.classList.toggle("close-to-limit", total >= BUDGET * 0.9 && total <= BUDGET);
  box.classList.toggle("over-limit", total > BUDGET);
  if (GAME_LANGUAGE !== "en") {
    $("budgetBox").querySelector(".budget-line span").textContent = gameT(GAME_LANGUAGE, "budget");
    $("budgetHint").textContent = total > BUDGET
      ? (GAME_LANGUAGE === "hi" ? "🙈 अरे! बजट पार हो गया। कुछ सामान हटाएँ!" : "🙈 અરે! બજેટ વધી ગયું. થોડી વસ્તુઓ દૂર કરો!")
      : total >= BUDGET * 0.9
        ? (GAME_LANGUAGE === "hi" ? "🎯 बहुत करीब! बजट के अंदर रहें!" : "🎯 બહુ નજીક! બજેટમાં રહો!")
        : gameT(GAME_LANGUAGE, "hint");
    return;
  }
  $("budgetHint").textContent = total === BUDGET - 1
    ? "😲 WOW! Just ₹1 left! So close!"
    : total >= BUDGET * 0.9 && total <= BUDGET
      ? "🎯 Almost there! Stay under your budget!"
      : total > BUDGET
        ? "🙈 Oops! That's over your budget. Remove something!"
        : "Pick items and watch your basket fill up!";
}

function productPhoto(item) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff7e8"/><stop offset="1" stop-color="#e9f4ff"/></linearGradient></defs><rect width="240" height="180" rx="22" fill="url(#g)"/><circle cx="35" cy="30" r="12" fill="#ffd28b" opacity=".65"/><circle cx="205" cy="145" r="19" fill="#bde6cb" opacity=".65"/><text x="120" y="116" text-anchor="middle" font-size="88">' + item.emoji + "</text></svg>";
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

function renderProducts() {
  $("marketPages").innerHTML = CATEGORIES.map((category, index) =>
    '<section class="market-page" data-page="' + index + '">' + category.items.map((row) => {
      const item = ITEMS.find((entry) => entry.id === row[0]);
      const qty = selected[item.id] || 0;
      const name = gameItemName(GAME_LANGUAGE, item.id, item.name);
      const addLabel = GAME_LANGUAGE === "en" ? (qty ? "Add more" : "+ Add") : gameT(GAME_LANGUAGE, qty ? "more" : "add");
      return '<article class="product-card ' + (qty ? "added" : "") + '"><div class="product-photo"><img src="' + productPhoto(item) + '" alt="' + name + '"></div><div class="product-info"><div class="product-name">' + name + '</div><div class="product-unit">' + item.unit + '</div><div class="product-price">' + money(item.price) + '</div><div class="product-actions"><button data-add="' + item.id + '">' + addLabel + '</button><span class="qty">' + (qty ? "× " + qty : "") + "</span></div></div></article>";
    }).join("") + "</section>"
  ).join("");
  $("marketPages").querySelectorAll("[data-add]").forEach((button) => {
    button.onclick = () => {
      selected[button.dataset.add] = (selected[button.dataset.add] || 0) + 1;
      renderProducts();
      renderSelected();
    };
  });
  renderPageDots();
  updatePageUI();
}

function renderPageDots() {
  $("pageDots").innerHTML = CATEGORIES.map((category, index) =>
    '<button class="page-dot ' + (index === page ? "active" : "") + '" aria-label="Go to ' + category.title + '" data-page="' + index + '"></button>'
  ).join("");
  $("pageDots").querySelectorAll("button").forEach((button) => {
    button.onclick = () => goPage(+button.dataset.page);
  });
}

function goPage(index) {
  page = Math.max(0, Math.min(CATEGORIES.length - 1, index));
  $("marketViewport").scrollTo({ left: $("marketViewport").clientWidth * page, behavior: "smooth" });
  updatePageUI();
}

function updatePageUI() {
  const category = CATEGORIES[page];
  if (GAME_LANGUAGE === "en") {
    $("pageTitle").textContent = category.title;
    $("pageSubtitle").textContent = category.subtitle;
    $("prevPage").textContent = "← Back";
    $("nextPage").textContent = "Next aisle →";
  } else {
    $("pageTitle").textContent = gameT(GAME_LANGUAGE, "aisles")[page];
    $("pageSubtitle").textContent = gameT(GAME_LANGUAGE, "subs")[page];
    $("prevPage").textContent = gameT(GAME_LANGUAGE, "back");
    $("nextPage").textContent = gameT(GAME_LANGUAGE, "next");
  }
  $("pageNumber").textContent = (page + 1) + " / " + CATEGORIES.length;
  $("prevPage").disabled = page === 0;
  $("nextPage").disabled = page === CATEGORIES.length - 1;
  $("pageDots").querySelectorAll("button").forEach((button, index) => button.classList.toggle("active", index === page));
}

let scrollTimer;
$("marketViewport").addEventListener("scroll", () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    page = Math.round($("marketViewport").scrollLeft / Math.max(1, $("marketViewport").clientWidth));
    updatePageUI();
  }, 80);
});
$("prevPage").onclick = () => goPage(page - 1);
$("nextPage").onclick = () => goPage(page + 1);

function renderSelected() {
  const items = ITEMS.filter((item) => selected[item.id]);
  const count = items.reduce((sum, item) => sum + selected[item.id], 0);
  $("selectedCount").textContent = GAME_LANGUAGE === "en"
    ? count + " items in your basket"
    : count + " " + gameT(GAME_LANGUAGE, "count");
  $("selectedList").textContent = items.length
    ? items.map((item) => gameItemName(GAME_LANGUAGE, item.id, item.name) + " × " + selected[item.id] + " — " + money(item.price * selected[item.id])).join("\n")
    : "Your selected groceries will appear here.";
  updateBudget();
  $("finishBtn").disabled = !items.length && !clips.length;
  if (GAME_LANGUAGE !== "en") $("finishBtn").textContent = gameT(GAME_LANGUAGE, "finish");
}

function listText() {
  return ITEMS.filter((item) => selected[item.id]).map((item) => item.name + " × " + selected[item.id] + " — " + money(item.price * selected[item.id])).join("\n") || "No items selected yet.";
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

function applyGameLanguage() {
  document.documentElement.lang = GAME_LANGUAGE;
  $("readyTitle").textContent = GAME_LANGUAGE === "en" ? "Ready to play?" : gameT(GAME_LANGUAGE, "ready");
  $("name").placeholder = GAME_LANGUAGE === "en" ? "Your name" : gameT(GAME_LANGUAGE, "name");
  $("joinBtn").textContent = GAME_LANGUAGE === "en" ? "Let's go shopping!" : gameT(GAME_LANGUAGE, "join");
  document.querySelector(".mascot-kicker").textContent = GAME_LANGUAGE === "en" ? "YOUR SHOPPING BUDDY" : (GAME_LANGUAGE === "hi" ? "आपकी खरीदारी की दोस्त" : "તમારી ખરીદીની મિત્ર");
  document.querySelector(".mascot-welcome h2").textContent = GAME_LANGUAGE === "en" ? "Hi! I'm Prisha! 👋" : (GAME_LANGUAGE === "hi" ? "नमस्ते! मैं प्रिशा हूँ! 👋" : "નમસ્તે! હું પ્રિશા છું! 👋");
  document.querySelector(".mascot-welcome p").textContent = GAME_LANGUAGE === "en" ? "Let's go shopping together. Fill our basket and have fun!" : (GAME_LANGUAGE === "hi" ? "आइए साथ में खरीदारी करें और अपनी टोकरी भरें!" : "ચાલો સાથે ખરીદી કરીએ અને ટોપલી ભરીએ!");
  if (!$("round").hidden) {
    renderProducts();
    renderSelected();
    updatePageUI();
  }
}

$("languageSelect").addEventListener("change", (event) => {
  GAME_LANGUAGE = event.target.value;
  applyGameLanguage();
});

function showJoinError(message) {
  const box = $("joinError");
  if (box) {
    box.hidden = !message;
    box.textContent = message || "";
  }
}

function enterLobby() {
  player = ($("name").value || "").trim() || window.__prishaPlayer || "Shopper";
  $("name").value = player;
  showJoinError("");
  $("welcome").textContent = "Welcome, " + player;
  hide("join");
  show("lobby");
}

$("joinBtn").onclick = enterLobby;
window.__prishaAppReady = true;
window.__prishaEnterLobby = enterLobby;

document.querySelectorAll("[data-budget]").forEach((button) => {
  button.onclick = () => {
    $("budgetInput").value = button.dataset.budget;
    document.querySelectorAll("[data-budget]").forEach((other) => other.classList.toggle("chosen", other === button));
  };
});

$("startBtn").onclick = () => {
  if (!player) player = window.__prishaPlayer || ($("name").value || "").trim() || "Shopper";
  const entered = Number($("budgetInput").value);
  if (!Number.isFinite(entered) || entered < 100 || entered > 10000000) {
    alert("Choose a budget between ₹100 and ₹1 crore.");
    return;
  }
  BUDGET = Math.round(entered);
  clips = [];
  selected = {};
  page = 0;
  $("clips").innerHTML = "";
  $("count").textContent = "0";
  hide("lobby");
  show("round");
  show("pttDock");
  $("nextBtn").disabled = true;
  renderProducts();
  renderSelected();
  renderVoiceOrders();
  $("status").textContent = "READY";
  $("finishBtn").disabled = true;
  setFeedback("Hold the green button and tell Prisha what you need.");
  updateBudget();
};

async function processClip(clip) {
  clip.pending = true;
  renderVoiceOrders();
  try {
    const transcribed = await transcribeWav(clip.wav, GAME_LANGUAGE);
    clip.text = transcribed.text;
    if (!clip.text) throw new Error("No speech heard");
    setFeedback("Matching your words to the shelf…");
    const resolved = await resolveOrders(clip.text, GAME_LANGUAGE);
    clip.correctedText = resolved.correctedText;
    clip.orders = resolved.orders;
    clip.source = resolved.source;
    clip.error = "";
    setFeedback("✅ " + (clip.correctedText || clip.text));
  } catch (error) {
    clip.error = error && error.message ? error.message : String(error);
    clip.orders = [];
    setFeedback("Could not transcribe that order. Hold and try again.");
  } finally {
    clip.pending = false;
    renderVoiceOrders();
    renderSelected();
  }
}

async function startRec() {
  if (recording || busy) return;
  holdActive = true;
  try {
    await recorder.start();
    if (!holdActive) {
      try { await recorder.stop(); } catch { /* released before capture started */ }
      return;
    }
    recording = true;
    $("ptt").classList.add("recording");
    $("ptt").setAttribute("aria-pressed", "true");
    $("pttLabel").textContent = "LISTENING…";
    $("pttHint").textContent = "Release when you finish speaking";
    setFeedback(GAME_LANGUAGE === "en" ? "🎙️ Prisha is listening…" : gameT(GAME_LANGUAGE, "listening"));
    $("status").textContent = "RECORDING";
  } catch (error) {
    holdActive = false;
    recording = false;
    if (error && error.message === "Recording cancelled") return;
    alert("Please allow microphone access");
  }
}

async function wavFingerprint(wav) {
  if (!wav) return "";
  const buffer = typeof wav.arrayBuffer === "function" ? await wav.arrayBuffer() : wav;
  const bytes = new Uint8Array(buffer);
  let hash = bytes.length >>> 0;
  const step = Math.max(1, Math.floor(bytes.length / 96));
  for (let i = 0; i < bytes.length; i += step) hash = Math.imul(hash ^ bytes[i], 16777619) >>> 0;
  if (bytes.length) hash = Math.imul(hash ^ bytes[bytes.length - 1], 16777619) >>> 0;
  return hash.toString(16) + ":" + bytes.length;
}

function isDuplicateClip(fingerprint, transcript, ignoreLast) {
  const last = ignoreLast ? clips[clips.length - 2] : clips[clips.length - 1];
  if (!last) return false;
  const recent = Date.now() - (last.addedAt || 0) < 1600;
  if (recent && fingerprint && last.fingerprint && last.fingerprint === fingerprint) return true;
  const spoken = String(transcript || "").trim().toLowerCase();
  const previous = String(last.correctedText || last.text || "").trim().toLowerCase();
  return Boolean(recent && spoken && previous && spoken === previous);
}

async function stopRec() {
  holdActive = false;
  if (!recording || stopping) return;
  stopping = true;
  recording = false;
  $("status").textContent = "TRANSCRIBING";
  $("pttLabel").textContent = "WRITING…";
  $("pttHint").textContent = "Prisha is writing your order";
  setFeedback(GAME_LANGUAGE === "en" ? "✨ Writing down what you said…" : gameT(GAME_LANGUAGE, "saved"));
  $("ptt").classList.remove("recording");
  $("ptt").setAttribute("aria-pressed", "false");
  try {
    const wav = await recorder.stop();
    const fingerprint = await wavFingerprint(wav);
    if (isDuplicateClip(fingerprint)) {
      setFeedback("That clip was already added.");
      $("status").textContent = "READY";
      return;
    }
    const clip = { wav, fingerprint, addedAt: Date.now(), text: "", correctedText: "", orders: [], pending: true, error: "" };
    clips.push(clip);
    $("count").textContent = String(clips.length);
    $("finishBtn").disabled = false;
    renderVoiceOrders();
    await processClip(clip);
    if (isDuplicateClip("", clip.correctedText || clip.text, true)) {
      clips.pop();
      $("count").textContent = String(clips.length);
      renderVoiceOrders();
      setFeedback("That clip was already added.");
    }
  } catch (error) {
    setFeedback("Audio error: " + (error && error.message ? error.message : "please try again"));
    $("status").textContent = "AUDIO ERROR";
  } finally {
    stopping = false;
    $("pttLabel").textContent = "HOLD TO SPEAK";
    $("pttHint").textContent = "Tell Prisha what you need";
  }
}

const ptt = $("ptt");
ptt.addEventListener("contextmenu", (event) => event.preventDefault());
ptt.addEventListener("selectstart", (event) => event.preventDefault());
ptt.addEventListener("dragstart", (event) => event.preventDefault());
ptt.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  event.stopPropagation();
  try { ptt.setPointerCapture(event.pointerId); } catch { /* capture is optional */ }
  startRec();
});
["pointerup", "pointercancel", "lostpointercapture"].forEach((name) => {
  ptt.addEventListener(name, (event) => {
    event.preventDefault();
    stopRec();
  });
});

$("copyBtn").onclick = async () => {
  const ok = await copyText(listText());
  $("copyBtn").textContent = ok ? "Copied!" : "Copy failed";
  setTimeout(() => { $("copyBtn").textContent = "Copy list"; }, 1600);
};

function playCelebration(won, total) {
  const margin = BUDGET - total;
  const goodMargin = won && margin >= BUDGET * 0.1;
  const box = $("celebration");
  box.className = "celebration " + (won ? (goodMargin ? "win-big" : "win-close") : "loss");
  $("resultFace").textContent = won ? "😄" : "😭";
  $("resultTitle").textContent = won ? "YOU DID IT!" : "OH NO! TRY AGAIN!";
  $("resultMessage").textContent = won
    ? (goodMargin ? "Brilliant! You saved " + money(margin) + "!" : "So close to your budget! Nice shopping!")
    : "Over budget by " + money(Math.max(0, total - BUDGET)) + ". Try again!";
  $("confetti").innerHTML = won
    ? Array.from({ length: goodMargin ? 70 : 28 }, (_, i) => '<i style="--x:' + ((i * 37) % 100) + "%;--c:" + ["#f47721", "#22a65a", "#f2c94c", "#4597dc", "#e76ca0", "#7b61ff"][i % 6] + ";--d:" + (1.4 + (i % 8) * 0.2) + "s;--delay:-" + (i % 11) * 0.17 + 's"></i>').join("")
    : "";
  if (GAME_LANGUAGE !== "en") {
    $("resultTitle").textContent = gameT(GAME_LANGUAGE, won ? "winTitle" : "loseTitle");
    $("resultMessage").textContent = won ? (total >= BUDGET * 0.9 ? gameT(GAME_LANGUAGE, "near") : gameT(GAME_LANGUAGE, "great")) : gameT(GAME_LANGUAGE, "try");
  }
}

function billingText(key) {
  const all = {
    en: { title: "Creating your bill…", subtitle: "Prisha is checking your basket and adding everything up.", one: "⏳ Checking your shopping basket…", two: "○ Calculating item prices…", three: "○ Printing your bill…", done: "✓ Your bill is ready!" },
    hi: { title: "आपका बिल बन रहा है…", subtitle: "प्रिशा आपकी टोकरी और कुल कीमत जाँच रही है।", one: "⏳ आपकी खरीदारी जाँची जा रही है…", two: "○ सामान की कीमत जोड़ी जा रही है…", three: "○ आपका बिल तैयार हो रहा है…", done: "✓ आपका बिल तैयार है!" },
    gu: { title: "તમારું બિલ બની રહ્યું છે…", subtitle: "પ્રિશા તમારી ટોપલી અને કુલ કિંમત ચકાસી રહી છે.", one: "⏳ તમારી ખરીદી તપાસી રહી છે…", two: "○ વસ્તુઓની કિંમત ગણાઈ રહી છે…", three: "○ તમારું બિલ છપાઈ રહ્યું છે…", done: "✓ તમારું બિલ તૈયાર છે!" },
  };
  return (all[GAME_LANGUAGE] || all.en)[key];
}

function billingStage(stage) {
  const fill = $("billingProgressFill");
  const steps = [$("billingStepOne"), $("billingStepTwo"), $("billingStepThree")];
  const labels = ["one", "two", "three"];
  steps.forEach((el, index) => {
    el.classList.toggle("active", index === stage - 1);
    el.classList.toggle("complete", index < stage - 1);
    const key = labels[index];
    el.textContent = index < stage - 1
      ? "✓ " + billingText(key).replace(/^[^ ]+ /, "")
      : index === stage - 1
        ? billingText(key)
        : "○ " + billingText(key).replace(/^[^ ]+ /, "");
  });
  fill.style.width = (stage === 1 ? 22 : stage === 2 ? 64 : 92) + "%";
}

function showBilling() {
  $("billingTitle").textContent = billingText("title");
  $("billingSubtitle").textContent = billingText("subtitle");
  $("billingOverlay").hidden = false;
  document.body.classList.add("billing-open");
  billingStage(1);
}

function hideBilling() {
  $("billingOverlay").hidden = true;
  document.body.classList.remove("billing-open");
}

$("finishBtn").onclick = async () => {
  if ((!clips.length && !Object.keys(selected).length) || busy) return;
  busy = true;
  $("finishBtn").disabled = true;
  $("status").textContent = clips.length ? "TRANSCRIBING" : "BUILDING BASKET";
  showBilling();
  try {
    billingStage(1);
    for (const clip of clips) {
      if (clip.pending) {
        while (clip.pending) await new Promise((resolve) => setTimeout(resolve, 150));
      }
      if (!clip.text && clip.wav && !clip.error) await processClip(clip);
      if (clip.text && !(clip.orders && clip.orders.length)) {
        const resolved = await resolveOrders(clip.text, GAME_LANGUAGE);
        clip.correctedText = resolved.correctedText;
        clip.orders = resolved.orders;
      }
    }
    billingStage(2);
    $("billingSubtitle").textContent = "Prisha is reading your order…";
    const basket = new Map();
    let sum = 0;
    for (const item of ITEMS) {
      if (!selected[item.id]) continue;
      const qty = selected[item.id];
      basket.set(item.id, { name: item.name, emoji: item.emoji, q: qty, packs: qty, total: item.price * qty, details: [qty + " × " + item.unit] });
      sum += item.price * qty;
    }
    for (const clip of clips) {
      for (const order of clip.orders || []) {
        const item = order.item;
        const qty = order.packs;
        const previous = basket.get(item.id) || { name: item.name, emoji: item.emoji, q: 0, packs: 0, total: 0, details: [] };
        previous.packs = (previous.packs || 0) + qty;
        previous.q = previous.packs;
        previous.total += order.cost;
        previous.details = [combinePacks(item, previous.packs).label];
        basket.set(item.id, previous);
        sum += order.cost;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 550));
    billingStage(3);
    $("billingTitle").textContent = billingText("done");
    $("billingSubtitle").textContent = billingText("done");
    $("billingProgressFill").style.width = "100%";
    [$("billingStepOne"), $("billingStepTwo"), $("billingStepThree")].forEach((el) => el.classList.add("complete"));
    await new Promise((resolve) => setTimeout(resolve, 700));
    hideBilling();
    hide("round");
    hide("pttDock");
    show("result");
    const won = sum <= BUDGET && basket.size > 0;
    lastReportData = { player, total: sum, budget: BUDGET, won, items: Array.from(basket.values()).map((item) => ({ ...item })) };
    playCelebration(won, sum);
    $("cart").innerHTML = Array.from(basket.values()).map((item) =>
      '<div class="product-card"><div class="product-photo"><span class="fallback">' + (item.emoji || "🛍️") + '</span></div><div class="product-info"><div class="product-name">' + item.name + " · " + (item.details || [item.q + " packs"]).join(", ") + '</div><div class="product-price">' + money(item.total) + "</div></div></div>"
    ).join("") + clips.flatMap((clip) =>
      clip.orders && clip.orders.length
        ? clip.orders.map((order) => '<div class="product-card"><div class="product-info"><span>' + (clip.correctedText || clip.text || "No speech") + "</span><b>" + order.item.name + " · " + order.label + "</b></div></div>")
        : ['<div class="product-card"><div class="product-info"><span>' + (clip.error ? "Transcription error: " + clip.error : clip.text || "No speech") + "</span><b>Not recognised</b></div></div>"]
    ).join("");
    $("total").textContent = money(sum);
    $("total").parentElement.classList.toggle("near-total", sum >= BUDGET * 0.9 && sum <= BUDGET);
    $("message").textContent = sum > BUDGET ? "Over budget — you lost." : won ? "Within your budget — you win!" : "No valid items were accepted.";
    const saved = saveHistory({
      player,
      total: sum,
      won,
      playedAt: new Date().toISOString(),
      orders: [
        ...Array.from(basket.values()).map((item) => ({ transcript: item.name, accepted: true, item: item.name, quantity: item.details?.join(", ") || String(item.q) })),
        ...clips.flatMap((clip) =>
          clip.orders && clip.orders.length
            ? clip.orders.map((order) => ({ transcript: clip.correctedText || clip.text, accepted: true, item: order.item.name, quantity: order.q + " " + order.unit }))
            : [{ transcript: clip.error || clip.text, accepted: false, item: "", quantity: 0 }]
        ),
      ],
    });
    $("message").textContent += saved ? " Game saved in this tab's session history." : " Game history could not be saved.";
  } catch (error) {
    hideBilling();
    $("status").textContent = "ERROR";
    alert("Could not prepare the bill. Please try again.");
  } finally {
    hideBilling();
    busy = false;
    $("finishBtn").disabled = !(Object.keys(selected).length || clips.length);
  }
};

function makeReportImage() {
  if (!lastReportData) throw new Error("No shopping report is ready yet.");
  const data = lastReportData;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const width = 1080;
  const rowH = 92;
  const top = 470;
  const footer = 250;
  canvas.width = width;
  canvas.height = Math.max(1300, top + Math.max(1, data.items.length) * rowH + footer);
  const grad = ctx.createLinearGradient(0, 0, width, canvas.height);
  grad.addColorStop(0, "#fff7e9");
  grad.addColorStop(1, "#edf5ff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, canvas.height);
  ctx.fillStyle = "#12345a";
  ctx.fillRect(0, 0, width, 260);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 48px Arial";
  ctx.fillText("PRISHA SHOPPER", 64, 86);
  ctx.fillStyle = "#ff9a52";
  ctx.font = "bold 28px Arial";
  ctx.fillText("SHOPPING REPORT", 66, 137);
  ctx.fillStyle = "#ffffff";
  ctx.font = "32px Arial";
  ctx.fillText("Player: " + (data.player || "Shopper"), 66, 202);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 52px Arial";
  ctx.fillText(data.won ? "🎉 YOU WON!" : "🙈 OVER BUDGET", 64, 340);
  ctx.fillStyle = "#12345a";
  ctx.font = "30px Arial";
  ctx.fillText(new Date().toLocaleString(), 66, 402);
  let y = top;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(48, y - 54, width - 96, Math.max(1, data.items.length) * rowH + 90);
  ctx.fillStyle = "#12345a";
  ctx.font = "bold 27px Arial";
  ctx.fillText("YOUR BASKET", 82, y - 5);
  y += 48;
  data.items.forEach((item, index) => {
    ctx.fillStyle = index % 2 ? "#f2f6fb" : "#fffaf2";
    ctx.fillRect(68, y - 48, width - 136, rowH);
    ctx.font = "38px Arial";
    ctx.fillStyle = "#12345a";
    ctx.fillText(item.emoji || "🛍️", 92, y + 8);
    ctx.font = "bold 27px Arial";
    ctx.fillText(String(item.name || "Item").slice(0, 32), 166, y - 4);
    ctx.font = "22px Arial";
    ctx.fillStyle = "#607287";
    ctx.fillText((item.details || [String(item.q || 1) + " item(s)"]).join(", ").slice(0, 54), 166, y + 30);
    ctx.textAlign = "right";
    ctx.font = "bold 28px Arial";
    ctx.fillStyle = "#12345a";
    ctx.fillText(money(item.total || 0), width - 92, y + 8);
    ctx.textAlign = "left";
    y += rowH;
  });
  y += 70;
  ctx.fillStyle = "#12345a";
  ctx.font = "bold 34px Arial";
  ctx.fillText("Shopping budget", 78, y);
  ctx.textAlign = "right";
  ctx.fillText(money(data.budget), width - 78, y);
  ctx.textAlign = "left";
  y += 66;
  ctx.font = "bold 48px Arial";
  ctx.fillText("TOTAL", 78, y);
  ctx.textAlign = "right";
  ctx.fillText(money(data.total), width - 78, y);
  ctx.textAlign = "left";
  y += 75;
  ctx.fillStyle = data.won ? "#16834a" : "#c04437";
  ctx.font = "bold 30px Arial";
  const diff = Math.abs(data.budget - data.total);
  ctx.fillText(data.won ? "You saved " + money(diff) : "Over budget by " + money(diff), 78, y);
  ctx.fillStyle = "#607287";
  ctx.font = "23px Arial";
  ctx.fillText("A fun shopping game with Prisha • Powered by Sanket", 78, canvas.height - 55);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not create report image")), "image/png"));
}

async function reportBase64(blob) {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function saveReportImage() {
  const blob = await makeReportImage();
  if (window.AndroidBridge?.saveReportImage) {
    window.AndroidBridge.saveReportImage(await reportBase64(blob));
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "prisha-shopper-report.png";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function shareReportImage() {
  const blob = await makeReportImage();
  const caption = "My Prisha Shopper result: " + (lastReportData.won ? "I stayed within budget! 🎉" : "I went over budget! 🙈") + " Total " + money(lastReportData.total) + ". Play at https://vibhvesh.github.io/sanketptt/sanket-game/";
  if (window.AndroidBridge?.shareReportImage) {
    window.AndroidBridge.shareReportImage(await reportBase64(blob), caption);
    return;
  }
  const file = new File([blob], "prisha-shopper-report.png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: "Prisha Shopper report", text: caption });
  } else {
    await saveReportImage();
    window.open("https://wa.me/?text=" + encodeURIComponent(caption + " (The report picture has been saved; attach it from your gallery.)"), "_blank", "noopener");
  }
}

$("saveReport").onclick = () => saveReportImage().catch((error) => alert("Could not save the report image: " + error.message));
$("shareReport").onclick = () => shareReportImage().catch((error) => {
  if (error.name !== "AbortError") alert("Sharing was not available. Please use Save report picture and share it from your gallery.");
});
$("copyResult").onclick = async () => {
  const ok = await copyText(Array.from(document.querySelectorAll("#cart .product-card")).map((node) => node.innerText).join("\n") + "\nTotal: " + $("total").textContent);
  $("copyResult").textContent = ok ? "Copied!" : "Copy failed";
};
$("againBtn").onclick = () => {
  hide("result");
  show("lobby");
};
$("historyBtn").onclick = () => {
  const games = getHistory().filter((game) => game.player.toLowerCase() === player.toLowerCase());
  show("history");
  $("historyText").textContent = games.length
    ? games.map((game, index) => {
      const date = new Date(game.playedAt);
      return (index + 1) + ". " + date.toLocaleString() + " — " + (game.won ? "WON" : "LOST") + " — " + money(game.total) + "\n" + game.orders.map((order) => "   " + order.transcript + (order.accepted ? " → " + order.item + " × " + order.quantity : " → Rejected")).join("\n");
    }).join("\n\n")
    : "No games saved in this tab's session yet.";
};
$("closeHistory").onclick = () => hide("history");
