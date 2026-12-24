#!/usr/bin/env bash
# Optional, requires ffmpeg with libx264, pdftoppm and WeasyPrint.
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/runtime.sh
./scripts/setup.sh web
(cd web && node node_modules/vite/bin/vite.js build --configLoader native --logLevel warn)
mkdir -p demo
node web/scripts/offline.mjs
node web/scripts/frames.mjs
scenes=(open closed nyc detour planner specific hour findings)
bash scripts/frames.sh "${scenes[@]}"
for s in "${scenes[@]}"; do
    printf "file '%s.png'\nduration 6\n" "$s"
done > .cache/frames/scenes.txt
echo "file 'findings.png'" >> .cache/frames/scenes.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i .cache/frames/scenes.txt \
  -vf 'fps=12,format=yuv420p' -an -c:v libx264 -crf 17 -movflags +faststart demo/walkthrough.mp4
cp .cache/frames/{detour,planner}.png demo/
