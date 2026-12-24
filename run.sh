#!/usr/bin/env bash
# Serves the demo on http://localhost:$PORT (default 8000). Works offline once installed.
set -euo pipefail
cd "$(dirname "$0")"
./scripts/setup.sh web
cd web
node_modules/.bin/vite build --logLevel warn
echo "Close This Road: http://localhost:${PORT:-8000}"
exec node_modules/.bin/vite preview --host localhost --port "${PORT:-8000}" --strictPort
