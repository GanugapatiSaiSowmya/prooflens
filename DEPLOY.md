# Launch guide: from zip to earning (all free)

Total time: about 1–2 hours spread over a few days, because store reviews take time.
Do the steps in order. Each one only needs a free account.

---

## Step 0 · Put the code on GitHub (10 min)
1. Unzip the project. Create a **public** repo on github.com called `prooflens`.
2. In the project folder:
   ```bash
   git init && git add . && git commit -m "ProofLens v1"
   git branch -M main
   git remote add origin https://github.com/<you>/prooflens.git
   git push -u origin main
   ```

## Step 1 · Website on GitHub Pages (5 min, free)
1. Repo → **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**.
2. Your site goes live at `https://<you>.github.io/prooflens/web/` (the root page redirects there).
   Every time you upload changed files, it redeploys within a minute or two.
4. **Sanity check (important, 2 min):** open the site, then
   - drop a photo you took on your phone → it should lean **Real**;
   - drop an image you generated with ChatGPT / Gemini / Midjourney → it should lean **AI**
     (ChatGPT images usually also show a file clue).

   If the results are clearly flipped, set `positiveMeansAI: false` in `shared/model-config.js`, run `bash scripts/build.sh`, and push. (The original code says the output means "fake", so this should not be needed.)

*Alternative host:* Cloudflare Pages (free) → "Upload assets" → drag the `web` folder.

## Step 2 · API on Render (10 min, free)
1. render.com → sign in with GitHub → **New → Blueprint** → pick the `prooflens` repo. It reads `render.yaml`.
2. Wait for the build (~5 min). Open `https://prooflens-api-xxxx.onrender.com/docs` and try `/v1/detect`.
3. Put that URL in `web/js/site-config.js` → `apiBase`, then push. This turns on "check by link" on the website.

> Render's free plan sleeps after 15 minutes idle, so the first request then takes about a minute.
> That's fine for launch. When paying customers arrive, upgrade to the $7/month plan; the API income should cover it.

## Step 3 · Sell the API on RapidAPI (20 min, free to list, they keep 25%)
1. rapidapi.com → **My APIs → Add API** → name "ProofLens AI Image Detector".
2. Base URL = your Render URL. Add the two endpoints: `POST /v1/detect` (multipart field `image`) and `POST /v1/detect-url` (JSON `{"url": "..."}`).
   You can import `https://<render-url>/openapi.json` instead.
3. **Gateway / security** tab: copy the *X-RapidAPI-Proxy-Secret*. In Render → Environment, set `RAPIDAPI_PROXY_SECRET` to it and set `REQUIRE_AUTH=true` so the only way in is through RapidAPI (or your own keys).
4. **Monetize** tab, suggested plans:
   | Plan | Price | Quota |
   |---|---|---|
   | Basic | $0 | 50 / month |
   | Pro | $9 / month | 2,000 / month |
   | Ultra | $29 / month | 10,000 / month |
5. Payouts go to PayPal. Put the listing URL in `site-config.js` → `rapidApiUrl`.

Selling keys directly instead: put them in Render's `API_KEYS` (comma-separated), charge through a Razorpay payment link, and email the key.

## Step 4 · Sell Extension Pro on Gumroad (15 min, free, ~10% + fees per sale)
1. gumroad.com → **New product → Digital product** "ProofLens Pro (lifetime)". Price: ₹149 (or $3).
2. In the product's **Content** tab, turn on **License key**. Copy the **product ID** shown there.
3. Paste it into `extension/config.js` → `gumroadProductId`. Add the product URL as `proUrl`, and your website URL as `websiteUrl`.
4. Put the product URL in `web/js/site-config.js` → `proUrl`.
5. Run `bash scripts/build.sh` → a fresh `dist/prooflens-extension.zip`.

Gumroad pays Indian sellers into an Indian bank account. Check the payout minimum in your settings.

## Step 5 · Publish the extension
**Microsoft Edge Add-ons: free.**
1. partner.microsoft.com → register for the Microsoft Edge program (individual account; you can sign in with GitHub).
2. **Create new extension** → upload `dist/prooflens-extension.zip`.
3. Paste the text from `STORE_LISTING.md`. Use `store-assets/` for the icon and screenshots.
4. Privacy policy URL: `https://<you>.github.io/prooflens/privacy.html`.
5. Review usually takes a few days.

**Chrome Web Store: one-time $5 fee.** It's the biggest audience, so it's worth it once Edge is live. Same zip, same text.

## Step 6 · Get users (this is what makes money)
- **Launch posts:** Reddit r/SideProject, r/InternetIsBeautiful, r/artificial, r/IndiaTech; "Show HN" on Hacker News; Product Hunt.
- **Ride the news:** whenever a fake AI image goes viral, reply with a ProofLens screenshot.
- **Short videos:** "Real or AI?" quizzes on Reels/Shorts, with the extension revealing the answer.
- **Direct outreach (best for API money):** small marketplaces (OLX-style), dating apps, photo contests, college fests, and newsrooms get AI uploads they have to moderate.
- **Tip jar:** add Buy Me a Coffee or Ko-fi to `site-config.js` → `supportUrl`.

## Updating later
Edit files → `bash scripts/build.sh` → `git push`. The website redeploys itself.
For the extension, bump `"version"` in `extension/manifest.json`, rebuild, and upload the new zip to each store.
