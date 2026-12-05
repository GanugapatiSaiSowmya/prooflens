// Looks for tell-tale AI-generator traces inside the image file itself.
// Many generators (and sites like ChatGPT, Gemini, Firefly) write these markers.
// Missing markers prove nothing: they are easy to strip, and screenshots drop them.
// Keep in sync with api/app/metadata.py.

const MARKERS = [
  { re: /trainedAlgorithmicMedia/, name: "IPTC tag: made by generative AI", strength: "strong" }, // case-sensitive: skips "compositeWithTrained..."
  { re: /compositeWithTrainedAlgorithmicMedia/, name: "IPTC tag: edited with generative AI", strength: "medium" },
  { re: /Steps: \d+[\s\S]{0,200}?Sampler:/, name: "Stable Diffusion generation settings", strength: "strong" },
  { re: /"(?:prompt|workflow)"\s*:\s*\{[\s\S]{0,400}?"class_type"/, name: "ComfyUI workflow", strength: "strong" },
  { re: /midjourney/i, name: "Mentions Midjourney", strength: "strong" },
  { re: /DALL[·\-· ]?E/i, name: "Mentions DALL-E", strength: "strong" },
  { re: /stable[ _-]?diffusion/i, name: "Mentions Stable Diffusion", strength: "strong" },
  { re: /NovelAI/, name: "Mentions NovelAI", strength: "strong" },
  { re: /Adobe Firefly/i, name: "Mentions Adobe Firefly", strength: "strong" },
  { re: /Leonardo\.?Ai/i, name: "Mentions Leonardo.Ai", strength: "strong" },
  { re: /GPT-4o|gpt-image|ChatGPT/, name: "Mentions an OpenAI image model", strength: "strong" },
  { re: /Google (?:AI|Imagen)|Imagen [0-9]/, name: "Mentions Google image AI", strength: "medium" },
];

const MAX_SCAN = 25 * 1024 * 1024;

export function scanBytes(bytes) {
  const view = bytes.length > MAX_SCAN ? bytes.subarray(0, MAX_SCAN) : bytes;
  const text = new TextDecoder("latin1").decode(view);
  const aiMarkers = [];
  for (const m of MARKERS) {
    if (!m.re.test(text)) continue;
    aiMarkers.push({ name: m.name, strength: m.strength });
  }
  const contentCredentials = /c2pa|jumbf|\bjumb/i.test(text);
  return { aiMarkers, contentCredentials };
}
