// Shared model settings for the website and the browser extension.
// The Python API (api/app/detector.py) uses the same numbers, so keep them in sync.
//
// Model: Community Forensics ViT-S/16 @384 (CVPR 2025, MIT licence), trained on
// images from 4,800+ generators. ONNX int8 build by onnx-community on Hugging Face.
// Output: a single logit. sigmoid(logit) = probability the image is AI-generated
// (training labels were real:0, fake:1).
export const MODEL = {
  name: "Community Forensics ViT-S/384 (int8)",
  url: "https://huggingface.co/onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX/resolve/main/onnx/model_quantized.onnx",
  resize: 440, // shortest side is resized to this...
  crop: 384,   // ...then a centre square of this size is cut out
  mean: [0.48145466, 0.4578275, 0.40821073],
  std: [0.26862954, 0.26130258, 0.27577711],
  positiveMeansAI: true,
};

// Probability bands shown to users. Always present results as a likelihood, never proof.
export const BANDS = [
  { min: 0.8, key: "likely_ai", label: "Likely AI-generated", tone: "ai" },
  { min: 0.55, key: "possibly_ai", label: "Possibly AI-generated", tone: "maybe" },
  { min: 0.3, key: "inconclusive", label: "Inconclusive", tone: "unsure" },
  { min: 0, key: "likely_real", label: "Likely a real photo", tone: "real" },
];
