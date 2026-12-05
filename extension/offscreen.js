import { analyzeBlob } from "./core/detector.js";

const MAX_BYTES = 25 * 1024 * 1024;
let queue = Promise.resolve(); // run one image at a time to keep memory low

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== "offscreen" || msg.type !== "detect") return false;
  queue = queue.then(() => run(msg.url)).then(sendResponse, (e) => sendResponse({ ok: false, error: e.message }));
  return true;
});

async function run(url) {
  if (!/^(https?:|data:)/.test(url)) throw new Error("This image can't be read (it isn't a normal web link).");
  const r = await fetch(url, { credentials: "omit" });
  if (!r.ok) throw new Error(`Couldn't download the image (HTTP ${r.status})`);
  const blob = await r.blob();
  if (blob.size > MAX_BYTES) throw new Error("Image is too large (over 25 MB)");
  const res = await analyzeBlob(blob);
  return {
    ok: true,
    aiProbability: res.aiProbability,
    label: res.final.label,
    tone: res.final.tone,
    byMetadata: res.final.key === "ai_metadata",
    markers: res.metadata.aiMarkers.map((m) => m.name),
    contentCredentials: res.metadata.contentCredentials,
  };
}
