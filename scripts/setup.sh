#!/usr/bin/env bash
# Installs what is missing, inside this folder only. Usage: setup.sh [web]
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .cache
export npm_config_cache="$PWD/.cache/npm" PIP_CACHE_DIR="$PWD/.cache/pip" PIP_DISABLE_PIP_VERSION_CHECK=1
command -v node >/dev/null || { echo "Node.js 22.18 or newer is needed: https://nodejs.org" >&2; exit 1; }
node -e 'const [a,b]=process.versions.node.split(".").map(Number);if(a<22||(a===22&&b<18)){console.error("Node.js 22.18 or newer is needed, found "+process.versions.node);process.exit(1)}'
if ! cmp -s web/package-lock.json web/node_modules/.installed-lock; then
  (cd web && NODE_OPTIONS='' npm ci --no-audit --no-fund)
  cp web/package-lock.json web/node_modules/.installed-lock
fi
[ "${1:-}" = web ] && exit 0
if ! cmp -s requirements.txt .venv/.installed-requirements; then
  PY=""
  for p in python3 python3.14 python3.13 python3.12; do
    if command -v "$p" >/dev/null && "$p" -c 'import sys; sys.exit(sys.version_info < (3, 12))'; then PY="$p"; break; fi
  done
  [ -n "$PY" ] || { echo "Python 3.12 or newer is needed" >&2; exit 1; }
  "$PY" -m venv --without-pip .venv
  if .venv/bin/python -V >/dev/null 2>&1; then
    .venv/bin/python -m ensurepip --upgrade >/dev/null
    .venv/bin/python -m pip install -q -r requirements.txt
  else
    # A macOS sandbox can allow files here while blocking venv symlink resolution.
    version=$("$PY" -c 'import sys; print("%d.%d" % sys.version_info[:2])')
    "$PY" -m pip install -q --no-warn-conflicts --target ".venv/lib/python$version/site-packages" --upgrade -r requirements.txt
  fi
  cp requirements.txt .venv/.installed-requirements
fi
