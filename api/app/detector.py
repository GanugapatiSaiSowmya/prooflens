"""ONNX detector - mirrors shared/detector.js so web, extension and API agree."""
from __future__ import annotations

import io
import os

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 60_000_000  # refuse decompression bombs

MODEL_NAME = "Community Forensics ViT-S/384 (int8)"
RESIZE, CROP = 440, 384
MEAN = np.array([0.48145466, 0.4578275, 0.40821073], dtype=np.float32)
STD = np.array([0.26862954, 0.26130258, 0.27577711], dtype=np.float32)
POSITIVE_MEANS_AI = os.getenv("POSITIVE_MEANS_AI", "true").lower() == "true"

BANDS = [
    (0.8, "likely_ai", "Likely AI-generated"),
    (0.55, "possibly_ai", "Possibly AI-generated"),
    (0.3, "inconclusive", "Inconclusive"),
    (0.0, "likely_real", "Likely a real photo"),
]


def band_for(p: float) -> tuple[str, str]:
    for threshold, key, label in BANDS:
        if p >= threshold:
            return key, label
    return BANDS[-1][1], BANDS[-1][2]


class Detector:
    def __init__(self, model_path: str):
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = int(os.getenv("ORT_THREADS", "2"))
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        self.session = ort.InferenceSession(model_path, opts, providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name

    @staticmethod
    def decode(data: bytes) -> Image.Image:
        img = Image.open(io.BytesIO(data))
        img = ImageOps.exif_transpose(img)
        return img.convert("RGB")

    @staticmethod
    def preprocess(img: Image.Image) -> np.ndarray:
        w, h = img.size
        scale = RESIZE / min(w, h)
        nw, nh = max(CROP, round(w * scale)), max(CROP, round(h * scale))
        img = img.resize((nw, nh), Image.BILINEAR)
        left, top = int(round((nw - CROP) / 2)), int(round((nh - CROP) / 2))
        img = img.crop((left, top, left + CROP, top + CROP))
        arr = np.asarray(img, dtype=np.float32) / 255.0
        arr = (arr - MEAN) / STD
        return arr.transpose(2, 0, 1)[None].astype(np.float32)

    def predict(self, img: Image.Image) -> float:
        logits = self.session.run(None, {self.input_name: self.preprocess(img)})[0].reshape(-1)
        logit = float(logits[0]) if logits.size == 1 else float(logits[1] - logits[0])
        p = 1.0 / (1.0 + np.exp(-logit))
        return float(p if POSITIVE_MEANS_AI else 1.0 - p)
