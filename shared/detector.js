// On-device AI-image detector. Runs ONNX Runtime Web (WebAssembly) in the browser,
// so images never leave the user's device and hosting costs nothing.
import * as ort from "./vendor/ort/ort.wasm.min.mjs";
import { MODEL, BANDS } from "./model-config.js";
import { scanBytes } from "./metadata.js";

ort.env.wasm.wasmPaths = new URL("./vendor/ort/", import.meta.url).href;
ort.env.wasm.numThreads = globalThis.crossOriginIsolated
  ? Math.min(4, navigator.hardwareConcurrency || 1)
  : 1;

const CACHE_NAME = "prooflens-model-v1";
let sessionPromise = null;

/** Download (once, then cached) and initialise the model. onProgress gets 0..1 or null if unknown. */
export function loadModel(onProgress) {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const bytes = await fetchModel(MODEL.url, onProgress);
      return ort.InferenceSession.create(bytes, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });
    })().catch((err) => {
      sessionPromise = null;
      throw err;
    });
  }
  return sessionPromise;
}

async function fetchModel(url, onProgress) {
  let cache = null;
  try {
    cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(url);
    if (hit) {
      onProgress?.(1);
      return new Uint8Array(await hit.arrayBuffer());
    }
  } catch {
    cache = null; // Cache API unavailable (private mode etc.) - just download.
  }

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Model download failed (HTTP ${res.status})`);
  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress?.(total ? received / total : null);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
  }
  if (cache) {
    try {
      await cache.put(url, new Response(bytes, { headers: { "content-type": "application/octet-stream" } }));
    } catch { /* quota exceeded - fine, we just re-download next time */ }
  }
  onProgress?.(1);
  return bytes;
}

function makeCanvas(size) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(size, size);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}

/** Resize shortest side to MODEL.resize, centre-crop MODEL.crop, normalise -> NCHW float32 tensor. */
export function preprocess(src) {
  const w = src.naturalWidth || src.width;
  const h = src.naturalHeight || src.height;
  if (!w || !h) throw new Error("Image has no size");
  const scale = MODEL.resize / Math.min(w, h);
  const cropInSrc = MODEL.crop / scale;
  const sx = (w - cropInSrc) / 2;
  const sy = (h - cropInSrc) / 2;
  const C = MODEL.crop;

  const canvas = makeCanvas(C);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, C, C);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, sx, sy, cropInSrc, cropInSrc, 0, 0, C, C);
  const { data } = ctx.getImageData(0, 0, C, C);

  const plane = C * C;
  const out = new Float32Array(3 * plane);
  const [m0, m1, m2] = MODEL.mean;
  const [s0, s1, s2] = MODEL.std;
  for (let i = 0, p = 0; i < plane; i++, p += 4) {
    out[i] = (data[p] / 255 - m0) / s0;
    out[plane + i] = (data[p + 1] / 255 - m1) / s1;
    out[2 * plane + i] = (data[p + 2] / 255 - m2) / s2;
  }
  return new ort.Tensor("float32", out, [1, 3, C, C]);
}

export function bandFor(p) {
  return BANDS.find((b) => p >= b.min) || BANDS[BANDS.length - 1];
}

/** Run the model on a decoded image (ImageBitmap / <img> / canvas). */
export async function classify(src) {
  const session = await loadModel();
  const input = preprocess(src);
  const out = await session.run({ [session.inputNames[0]]: input });
  const logits = out[session.outputNames[0]].data;
  const logit = logits.length === 1 ? Number(logits[0]) : Number(logits[1]) - Number(logits[0]);
  let p = 1 / (1 + Math.exp(-logit));
  if (!MODEL.positiveMeansAI) p = 1 - p;
  return p;
}

/**
 * Full check of an image file/blob: model score + file-metadata signals.
 * Returns { aiProbability, band, metadata, final }.
 */
export async function analyzeBlob(blob) {
  const [bitmap, bytes] = await Promise.all([
    createImageBitmap(blob, { imageOrientation: "from-image" }),
    blob.arrayBuffer().then((b) => new Uint8Array(b)),
  ]);
  try {
    const aiProbability = await classify(bitmap);
    return summarize(aiProbability, scanBytes(bytes));
  } finally {
    bitmap.close?.();
  }
}

export function summarize(aiProbability, metadata) {
  const band = bandFor(aiProbability);
  const strong = metadata.aiMarkers.filter((m) => m.strength === "strong");
  const final = strong.length
    ? { key: "ai_metadata", label: "AI-generated (stated in file metadata)", tone: "ai" }
    : { key: band.key, label: band.label, tone: band.tone };
  return { aiProbability, band, metadata, final, model: MODEL.name };
}

export { MODEL };
