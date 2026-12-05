import { loadModel, analyzeBlob, summarize } from "./core/detector.js";
import { SITE } from "./site-config.js";

const $ = (id) => document.getElementById(id);
const MAX_BYTES = 25 * 1024 * 1024;
let lastResult = null;
let previewUrl = null;

// ---------- links from site-config ----------
function link(href, text, cls = "btn") {
  const a = document.createElement("a");
  a.href = href; a.textContent = text; a.className = cls; a.target = "_blank"; a.rel = "noopener";
  return a;
}
$("year").textContent = new Date().getFullYear();
if (SITE.proUrl) { $("proBtn").href = SITE.proUrl; $("proBtn").hidden = false; $("proBtn").target = "_blank"; }
if (SITE.rapidApiUrl) {
  $("apiBtn").href = SITE.rapidApiUrl; $("apiBtn").hidden = false; $("apiBtn").target = "_blank";
  $("apiLinkWrap").append(link(SITE.rapidApiUrl, "Get an API key →"));
}
if (SITE.edgeStoreUrl) $("storeLinks").append(link(SITE.edgeStoreUrl, "Add to Edge"));
if (SITE.chromeStoreUrl) $("storeLinks").append(link(SITE.chromeStoreUrl, "Add to Chrome"));
if (!SITE.edgeStoreUrl && !SITE.chromeStoreUrl) $("storeLinks").textContent = "Coming soon to Chrome and Edge.";
if (SITE.contactEmail) { $("contactWrap").append("· "); const m = document.createElement("a"); m.href = `mailto:${SITE.contactEmail}`; m.textContent = SITE.contactEmail; $("contactWrap").append(m); }
if (SITE.supportUrl) { $("supportWrap").append(" · "); $("supportWrap").append(link(SITE.supportUrl, "Buy me a coffee ☕", "")); }
if (SITE.apiBase) $("urlForm").hidden = false;

// ---------- model warm-up ----------
const status = $("modelStatus");
function setStatus(t) { status.textContent = t; }
function warmUp() {
  return loadModel((p) => {
    setStatus(p == null || p >= 1 ? "Preparing detector…" : `Downloading detector… ${Math.round(p * 100)}% (one time, ~44 MB)`);
  }).then(() => setStatus("✓ Detector ready, running on your device"))
    .catch((e) => { setStatus(`Couldn't load the detector: ${e.message}. Check your connection and reload.`); throw e; });
}
// Start downloading once the page is idle so the first check feels fast.
(window.requestIdleCallback || setTimeout)(() => warmUp().catch(() => {}));

// ---------- input handling ----------
const drop = $("drop");
const fileInput = $("file");
drop.addEventListener("click", () => fileInput.click());
drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
fileInput.addEventListener("change", () => { if (fileInput.files[0]) checkFile(fileInput.files[0]); fileInput.value = ""; });
["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", (e) => {
  const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith("image/"));
  if (f) checkFile(f); else setStatus("That doesn't look like an image file.");
});
window.addEventListener("paste", (e) => {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
  if (item) { e.preventDefault(); checkFile(item.getAsFile()); }
});
$("urlForm").addEventListener("submit", (e) => { e.preventDefault(); checkUrl($("urlInput").value.trim()); });
$("againBtn").addEventListener("click", () => { $("result").hidden = true; drop.scrollIntoView({ behavior: "smooth", block: "center" }); });
$("shareBtn").addEventListener("click", async () => {
  if (!lastResult) return;
  const pct = Math.round(lastResult.aiProbability * 100);
  const text = `ProofLens says: ${lastResult.final.label} (${pct}% AI likelihood). Check your own images free: ${location.origin}${location.pathname}`;
  try { await navigator.clipboard.writeText(text); $("shareBtn").textContent = "Copied!"; }
  catch { prompt("Copy this:", text); }
  setTimeout(() => ($("shareBtn").textContent = "Copy result"), 1800);
});

// ---------- checks ----------
async function checkFile(file) {
  if (!file.type.startsWith("image/")) return setStatus("Please choose an image file.");
  if (file.size > MAX_BYTES) return setStatus("That image is over 25 MB. Try a smaller version.");
  showPending(URL.createObjectURL(file));
  try {
    await warmUp();
    setStatus("Analysing…");
    const res = await analyzeBlob(file);
    render(res);
    setStatus("✓ Done. Your image never left this device.");
  } catch (e) {
    console.error(e);
    $("verdict").textContent = "Couldn't read this image";
    $("verdict").className = "";
    setStatus(`Error: ${e.message}`);
  }
}

async function checkUrl(url) {
  if (!SITE.apiBase) return;
  try { new URL(url); } catch { return setStatus("That link doesn't look right."); }
  showPending(url);
  setStatus("Checking link…");
  try {
    const r = await fetch(`${SITE.apiBase.replace(/\/$/, "")}/v1/detect-url`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.detail || `HTTP ${r.status}`);
    render(summarize(j.ai_probability, {
      aiMarkers: j.metadata.ai_markers, contentCredentials: j.metadata.content_credentials,
    }));
    setStatus("✓ Done (link checks run on our server).");
  } catch (e) {
    $("verdict").textContent = "Couldn't check that link";
    setStatus(`${e.message}. Tip: save the image and drop it here instead.`);
  }
}

function showPending(src) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = src.startsWith("blob:") ? src : null;
  $("preview").src = src;
  $("verdict").textContent = "Analysing…";
  $("verdict").className = "";
  $("score").textContent = "–";
  $("signals").innerHTML = "";
  $("meter").style.left = "50%";
  $("result").hidden = false;
  $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function render(res) {
  lastResult = res;
  const pct = Math.round(res.aiProbability * 100);
  $("verdict").textContent = res.final.label;
  $("verdict").className = `tone-${res.final.tone}`;
  $("score").textContent = `${pct}%`;
  $("meter").style.left = `${Math.min(99, Math.max(1, pct))}%`;
  $("meterWrap").setAttribute("aria-label", `AI likelihood ${pct} percent`);
  const ul = $("signals");
  ul.innerHTML = "";
  const add = (text, cls = "") => { const li = document.createElement("li"); li.textContent = text; li.className = cls; ul.append(li); };
  for (const m of res.metadata.aiMarkers) add(`🏷️ File clue: ${m.name}`, m.strength === "strong" ? "strong" : "");
  if (res.metadata.contentCredentials) add("🔏 Has Content Credentials (C2PA). Inspect them at contentcredentials.org/verify", "info");
  if (!res.metadata.aiMarkers.length) add("No AI labels found in the file. That's common: most sites strip them, so this proves nothing either way.");
}
