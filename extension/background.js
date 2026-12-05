import { CONFIG } from "./config.js";

const MENU_ID = "prooflens-check";
const results = new Map(); // url -> result, small in-memory cache
const MAX_CACHE = 500;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: MENU_ID, title: "Is this AI? (ProofLens)", contexts: ["image"] });
});

// ---------- offscreen document hosts the model (service workers can't use canvas/wasm well) ----------
let creating = null;
async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (existing.length) return;
  if (!creating) {
    creating = chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["WORKERS"],
      justification: "Runs the on-device AI-image detection model.",
    }).finally(() => { creating = null; });
  }
  await creating;
}

async function detect(url) {
  if (results.has(url)) return results.get(url);
  await ensureOffscreen();
  const res = await chrome.runtime.sendMessage({ target: "offscreen", type: "detect", url });
  if (res?.ok) {
    if (results.size >= MAX_CACHE) results.delete(results.keys().next().value);
    results.set(url, res);
  }
  return res;
}

// ---------- right-click ----------
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;
  const url = info.srcUrl;
  const send = (msg) => chrome.tabs.sendMessage(tab.id, msg, { frameId: info.frameId ?? 0 }).catch(() => {});
  send({ type: "pending", url });
  const res = await detect(url).catch((e) => ({ ok: false, error: e.message }));
  send({ type: "result", url, res });
});

// ---------- Pro licence ----------
async function isPro() {
  if (!CONFIG.paywallEnabled) return true; // paywall not switched on yet
  const { pro } = await chrome.storage.local.get("pro");
  if (!pro?.key) return false;
  // Re-verify at most once a week; trust the cached answer otherwise (works offline).
  if (Date.now() - (pro.checkedAt || 0) < 7 * 864e5) return !!pro.valid;
  const valid = await verifyLicense(pro.key).catch(() => pro.valid);
  await chrome.storage.local.set({ pro: { ...pro, valid, checkedAt: Date.now() } });
  return valid;
}

async function verifyLicense(key) {
  key = key.trim();
  if (!key) return false;
  if (CONFIG.licenseProvider === "dodo") {
    // Public endpoint, no API key needed: https://docs.dodopayments.com/api-reference/licenses/validate-license
    const r = await fetch("https://live.dodopayments.com/licenses/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ license_key: key }),
    });
    const j = await r.json().catch(() => ({}));
    return r.ok && j.valid === true;
  }
  const body = new URLSearchParams({
    product_id: CONFIG.gumroadProductId,
    license_key: key,
    increment_uses_count: "false",
  });
  const r = await fetch("https://api.gumroad.com/v2/licenses/verify", { method: "POST", body });
  const j = await r.json().catch(() => ({}));
  const p = j.purchase || {};
  return Boolean(j.success && !p.refunded && !p.chargebacked && !p.disputed && !p.subscription_ended_at && !p.subscription_cancelled_at);
}

// ---------- messages from content script / popup ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.target === "offscreen") return false; // not for us
  (async () => {
    switch (msg?.type) {
      case "detect-request":
        if (!(await isPro())) return { ok: false, error: "pro_required" };
        return detect(msg.url);
      case "get-state": {
        const { autoScan = false, pro } = await chrome.storage.local.get(["autoScan", "pro"]);
        return { autoScan, pro: await isPro(), hasKey: !!pro?.key, paywall: !!CONFIG.paywallEnabled, config: CONFIG };
      }
      case "set-auto-scan":
        await chrome.storage.local.set({ autoScan: !!msg.value });
        return { ok: true };
      case "activate-license": {
        const valid = await verifyLicense(msg.key).catch(() => false);
        if (valid) await chrome.storage.local.set({ pro: { key: msg.key.trim(), valid, checkedAt: Date.now() } });
        return { ok: valid };
      }
      default:
        return { ok: false, error: "unknown message" };
    }
  })().then(sendResponse, (e) => sendResponse({ ok: false, error: e.message }));
  return true; // async response
});
