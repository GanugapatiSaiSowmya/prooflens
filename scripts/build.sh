#!/usr/bin/env bash
# Copies the shared detector + ONNX Runtime into web/ and extension/, and zips the extension.
# Run after changing anything in shared/:  bash scripts/build.sh
set -euo pipefail
cd "$(dirname "$0")/.."
ORT=node_modules/onnxruntime-web/dist
[ -d "$ORT" ] || npm install
for dest in web/js/core extension/core; do
  rm -rf "$dest"; mkdir -p "$dest/vendor/ort"
  cp shared/*.js "$dest/"
  cp "$ORT/ort.wasm.min.mjs" "$ORT/ort-wasm-simd-threaded.mjs" "$ORT/ort-wasm-simd-threaded.wasm" "$dest/vendor/ort/"
done
cp extension/icons/icon128.png web/favicon.png
mkdir -p dist
rm -f dist/prooflens-extension.zip
(cd extension && zip -qr ../dist/prooflens-extension.zip . -x '*.DS_Store')
echo "Built web/ and extension/  ->  dist/prooflens-extension.zip"
