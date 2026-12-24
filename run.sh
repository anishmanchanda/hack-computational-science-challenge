#!/usr/bin/env bash
# Serves the demo on http://localhost:$PORT (default 8000). Works offline once installed.
set -euo pipefail
cd "$(dirname "$0")"
source scripts/runtime.sh
./scripts/setup.sh web
cd web
node node_modules/vite/bin/vite.js build --configLoader native --logLevel warn
echo "Close This Road: http://localhost:${PORT:-8000}"
exec node node_modules/vite/bin/vite.js preview --configLoader native --host localhost --port "${PORT:-8000}" --strictPort
