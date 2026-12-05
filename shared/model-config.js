// Shared model settings for the website and the browser extension.
// The Python API (api/app/detector.py) uses the same numbers, so keep them in sync.
//
// Model: Detectra (Vontra/detectra-v1 on Hugging Face, MIT licence) - a ViT-S/16 @384
// AI-image detector built for in-browser use (fp16 ONNX, ~44 MB).
// Output: a single logit. sigmoid(logit) = probability the image is AI-generated.
// (The onnx-community CommunityForensics ONNX export was tested and found to have an
// untrained output head, so it is NOT used.)
export const MODEL = {
  name: "Detectra ViT-S/384",
  url: "https://huggingface.co/Vontra/detectra-v1/resolve/main/model.onnx",
  resize: 440, // shortest side is resized to this...
  crop: 384,   // ...then a centre square of this size is cut out
  mean: [0.485, 0.456, 0.406],
  std: [0.229, 0.224, 0.225],
  positiveMeansAI: true,
};

// Probability bands shown to users. Always present results as a likelihood, never proof.
export const BANDS = [
  { min: 0.8, key: "likely_ai", label: "Likely AI-generated", tone: "ai" },
  { min: 0.65, key: "possibly_ai", label: "Possibly AI-generated", tone: "maybe" },
  { min: 0.35, key: "inconclusive", label: "Inconclusive", tone: "unsure" },
  { min: 0, key: "likely_real", label: "Likely a real photo", tone: "real" },
];
