"""File-metadata AI markers. Keep in sync with shared/metadata.js."""
import re

MARKERS = [
    (re.compile(r"trainedAlgorithmicMedia"), "IPTC tag: made by generative AI", "strong"),  # case-sensitive on purpose
    (re.compile(r"compositeWithTrainedAlgorithmicMedia"), "IPTC tag: edited with generative AI", "medium"),
    (re.compile(r"Steps: \d+[\s\S]{0,200}?Sampler:"), "Stable Diffusion generation settings", "strong"),
    (re.compile(r'"(?:prompt|workflow)"\s*:\s*\{[\s\S]{0,400}?"class_type"'), "ComfyUI workflow", "strong"),
    (re.compile(r"midjourney", re.I), "Mentions Midjourney", "strong"),
    (re.compile(r"DALL[·\-· ]?E", re.I), "Mentions DALL-E", "strong"),
    (re.compile(r"stable[ _-]?diffusion", re.I), "Mentions Stable Diffusion", "strong"),
    (re.compile(r"NovelAI"), "Mentions NovelAI", "strong"),
    (re.compile(r"Adobe Firefly", re.I), "Mentions Adobe Firefly", "strong"),
    (re.compile(r"Leonardo\.?Ai", re.I), "Mentions Leonardo.Ai", "strong"),
    (re.compile(r"GPT-4o|gpt-image|ChatGPT"), "Mentions an OpenAI image model", "strong"),
    (re.compile(r"Google (?:AI|Imagen)|Imagen [0-9]"), "Mentions Google image AI", "medium"),
]
C2PA = re.compile(r"c2pa|jumbf|\bjumb", re.I)
MAX_SCAN = 25 * 1024 * 1024


def scan_bytes(data: bytes) -> dict:
    text = data[:MAX_SCAN].decode("latin-1")
    markers = [{"name": name, "strength": strength} for rx, name, strength in MARKERS if rx.search(text)]
    return {"ai_markers": markers, "content_credentials": bool(C2PA.search(text))}
