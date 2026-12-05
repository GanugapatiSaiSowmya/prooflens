# ProofLens: is this photo AI?

A private AI-image checker in three parts:

| Part | What it is | Where it runs | Cost to you |
|---|---|---|---|
| `web/` | Drag-and-drop checker website | In the visitor's browser (WebAssembly) | ₹0, on GitHub Pages |
| `extension/` | Chrome/Edge extension: right-click any image → badge. **Pro:** auto-badges every image | In the user's browser | ₹0 |
| `api/` | Paid REST API for businesses (upload or image URL) | Your server (Docker) | ₹0, on Render's free plan |

**Detector:** [Community Forensics](https://github.com/JeongsooP/Community-Forensics) ViT-S/384 (Park & Owens, CVPR 2025, MIT licence), trained on images from 4,800+ generators. It uses the int8 ONNX build from `onnx-community` (~37 MB). On top of the model, it scans the file for AI-generator labels (IPTC `trainedAlgorithmicMedia`, Stable Diffusion/ComfyUI settings, Midjourney/DALL-E/Firefly strings) and for C2PA Content Credentials.

👉 **To launch it, follow [DEPLOY.md](DEPLOY.md).**

## Project layout
```
shared/          detector + metadata scanner (edit here, then run the build)
web/             static website  (js/site-config.js = your links)
extension/       MV3 extension   (config.js = Gumroad product ID)
api/             FastAPI + onnxruntime, Dockerfile, tests
render.yaml      one-click Render deploy for the API
scripts/build.sh copies shared/ + ONNX Runtime into web/ and extension/, zips the extension
store-assets/    icon + screenshots for store listings
STORE_LISTING.md copy-paste text for the extension stores
```

## Run locally
```bash
npm install && bash scripts/build.sh
python3 -m http.server 8000 --directory web        # website → http://localhost:8000
# extension: chrome://extensions → Developer mode → Load unpacked → extension/

cd api && pip install -r requirements.txt pytest
curl -L -o model.onnx https://huggingface.co/onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX/resolve/main/onnx/model_quantized.onnx
MODEL_PATH=model.onnx uvicorn app.main:app --reload   # API docs → http://localhost:8000/docs
```

## Honesty note
Every AI-image detector makes mistakes, especially on screenshots, heavily compressed social-media images, and new generators. The UI always shows a likelihood, never a verdict of "fake", and tells users not to accuse people based on it. Keep it that way: it's the right thing to do, and it protects you.
