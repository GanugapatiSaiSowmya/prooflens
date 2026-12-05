const $ = (id) => document.getElementById(id);
const send = (msg) => chrome.runtime.sendMessage(msg);

async function refresh() {
  const s = await send({ type: "get-state" });
  $("auto").checked = s.autoScan && s.pro;
  $("auto").disabled = !s.pro;
  $("licence").hidden = s.pro;
  if (s.config.proUrl) { $("buy").href = s.config.proUrl; $("buy").hidden = false; }
  if (s.config.websiteUrl) { $("site").href = s.config.websiteUrl; $("siteWrap").hidden = false; }
  if (s.pro && s.paywall) $("msg").textContent = "✓ Pro active. Thank you!";
}

$("auto").addEventListener("change", async (e) => {
  await send({ type: "set-auto-scan", value: e.target.checked });
  $("msg").textContent = e.target.checked ? "Auto-badges on. Reload open tabs to apply." : "Auto-badges off.";
});

$("activate").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (!key) return;
  $("msg").textContent = "Checking licence…";
  const r = await send({ type: "activate-license", key });
  $("msg").textContent = r.ok ? "✓ Pro unlocked!" : "That key didn't work. Check it and try again.";
  if (r.ok) refresh();
});

refresh();
