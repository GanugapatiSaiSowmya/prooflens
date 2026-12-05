// Draws ProofLens badges on images. Plain script (content scripts can't be ES modules).
(() => {
  if (window.__prooflens) return;
  window.__prooflens = true;

  const MIN_SIZE = 160; // auto-scan skips icons, avatars, etc.
  const badges = new WeakMap(); // img -> badge element
  const scanned = new WeakSet();

  function imagesFor(url) {
    return [...document.images].filter((img) => img.currentSrc === url || img.src === url);
  }

  function badgeFor(img) {
    let b = badges.get(img);
    if (b && b.isConnected) return b;
    b = document.createElement("div");
    b.className = "prooflens-badge";
    b.setAttribute("role", "status");
    document.documentElement.appendChild(b);
    badges.set(img, b);
    place(img, b);
    return b;
  }

  function place(img, b) {
    const r = img.getBoundingClientRect();
    if (!r.width || !r.height) { b.style.display = "none"; return; }
    b.style.display = "";
    b.style.top = `${window.scrollY + r.top + 8}px`;
    b.style.left = `${window.scrollX + r.left + 8}px`;
  }

  function reposition() {
    for (const img of document.images) {
      const b = badges.get(img);
      if (b) place(img, b);
    }
  }
  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(reposition); };
  window.addEventListener("scroll", schedule, { passive: true, capture: true });
  window.addEventListener("resize", schedule, { passive: true });

  function show(img, res) {
    const b = badgeFor(img);
    b.className = "prooflens-badge";
    if (!res) { b.textContent = "ProofLens…"; b.classList.add("pl-pending"); return; }
    if (!res.ok) {
      b.textContent = "ProofLens: can't read";
      b.title = res.error || "";
      b.classList.add("pl-error");
      return;
    }
    const pct = Math.round(res.aiProbability * 100);
    const short = { ai: `AI ${pct}%`, maybe: `Maybe AI ${pct}%`, unsure: `Unsure ${pct}%`, real: `Real ${pct}%` }[res.tone];
    b.textContent = res.byMetadata ? "AI · file label" : short;
    b.classList.add(`pl-${res.tone}`);
    b.title = [
      `${res.label} (${pct}% AI likelihood)`,
      ...res.markers.map((m) => `File clue: ${m}`),
      res.contentCredentials ? "Has Content Credentials (C2PA)" : "",
      "An estimate, not proof.",
    ].filter(Boolean).join("\n");
  }

  function toast(text) {
    const t = document.createElement("div");
    t.className = "prooflens-toast";
    t.textContent = text;
    document.documentElement.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }

  // ---- results from right-click ----
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type !== "pending" && msg?.type !== "result") return;
    const imgs = imagesFor(msg.url);
    if (!imgs.length) {
      if (msg.type === "result") {
        const r = msg.res;
        toast(r?.ok ? `ProofLens: ${r.label} (${Math.round(r.aiProbability * 100)}% AI likelihood)` : `ProofLens: ${r?.error || "couldn't check"}`);
      }
      return;
    }
    imgs.forEach((img) => show(img, msg.type === "pending" ? null : msg.res));
  });

  // ---- Pro auto-scan ----
  let observer = null;
  function startAutoScan() {
    if (observer) return;
    observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const img = e.target;
        observer.unobserve(img);
        if (scanned.has(img)) continue;
        if (img.naturalWidth < MIN_SIZE || img.naturalHeight < MIN_SIZE) continue;
        if (e.boundingClientRect.width < 120 || e.boundingClientRect.height < 120) continue;
        const url = img.currentSrc || img.src;
        if (!/^https?:/.test(url)) continue;
        scanned.add(img);
        show(img, null);
        chrome.runtime.sendMessage({ type: "detect-request", url }).then((res) => {
          if (res?.error === "pro_required") { badges.get(img)?.remove(); stopAutoScan(); return; }
          show(img, res);
        }).catch(() => badges.get(img)?.remove());
      }
    }, { rootMargin: "200px" });
    const watch = (root) => root.querySelectorAll?.("img").forEach((img) => {
      if (img.complete) observer.observe(img);
      else img.addEventListener("load", () => observer?.observe(img), { once: true });
    });
    watch(document);
    mutation = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.nodeName === "IMG") watch({ querySelectorAll: () => [n] });
      else if (n.querySelectorAll) watch(n);
    })));
    mutation.observe(document.documentElement, { childList: true, subtree: true });
  }
  let mutation = null;
  function stopAutoScan() {
    observer?.disconnect(); observer = null;
    mutation?.disconnect(); mutation = null;
  }

  chrome.runtime.sendMessage({ type: "get-state" }).then((s) => {
    if (s?.autoScan && s?.pro) startAutoScan();
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes) => {
    if (!changes.autoScan) return;
    if (changes.autoScan.newValue) {
      chrome.runtime.sendMessage({ type: "get-state" }).then((s) => s?.pro && startAutoScan());
    } else stopAutoScan();
  });
})();
