# Store listing (Chrome Web Store / Edge Add-ons)

**Name:** ProofLens: Is this photo AI?

**Short description (≤132 chars):**
Right-click any image to check if it's AI-generated. Runs on your device, so images never leave your browser.

**Category:** Productivity (or Tools)

**Full description:**
Is that viral photo real, or made by AI? ProofLens tells you in seconds.

HOW IT WORKS
• Right-click any image → "Is this AI? (ProofLens)"
• A badge appears on the image: Real, Unsure, Maybe AI, or AI, with a likelihood score
• Hover the badge to see the details, including hidden AI labels found in the file

PRIVATE BY DESIGN
The detection model runs entirely inside your browser. Your images and browsing are never sent to us.

WHAT IT CHECKS
• A research-grade detector trained on images from 4,800+ AI generators (Community Forensics, CVPR 2025)
• Hidden AI labels that tools like ChatGPT, Midjourney, Stable Diffusion and Firefly often leave in files
• Content Credentials (C2PA)

PRO (one-time purchase)
• Auto-badges: every image you scroll past gets checked automatically, on Instagram, X, news sites, marketplaces and more

PLEASE NOTE
No detector is perfect. Screenshots, heavy compression, filters and brand-new generators can fool it. ProofLens shows a likelihood, not proof, so please don't use it alone to accuse anyone.

**Single purpose (Chrome asks for this):**
Detect whether images on web pages are likely AI-generated.

**Permission justifications:**
- `contextMenus`: adds the "Is this AI?" item when you right-click an image.
- `offscreen`: runs the detection model in a hidden extension page (service workers can't run it).
- `storage`: saves your settings (auto-scan on/off) and Pro licence status.
- Host permission `<all_urls>`: needed to download the image you asked to check from whatever site it's on, and to draw the result badge on that page. No browsing data is collected or sent anywhere.
- Remote code: **none.** All code is bundled. The model weights (data, not code) download from Hugging Face on first use.

**Data usage disclosures:** Does not collect user data. (The licence key a user types is sent to Gumroad only to verify a purchase.)

**Privacy policy URL:** https://<you>.github.io/prooflens/privacy.html
