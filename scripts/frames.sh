#!/usr/bin/env bash
# Optional media tools: WeasyPrint with WOFF2 support, Poppler and ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/runtime.sh
export DYLD_FALLBACK_LIBRARY_PATH="/opt/homebrew/lib:${DYLD_FALLBACK_LIBRARY_PATH:-}" PYTHONPATH="$PWD/.cache/media"
cd .cache/frames
for scene in "${@:-}"; do
  "${MEDIA_PYTHON:-python3}" -m weasyprint -q "$scene.html" "$scene.pdf"
  pdftoppm -f 1 -l 1 -r 96 -png -singlefile "$scene.pdf" "$scene"
done
