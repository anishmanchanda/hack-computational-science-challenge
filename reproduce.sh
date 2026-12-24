#!/usr/bin/env bash
# Recomputes every saved result, the solver comparison and the README figures.
set -euo pipefail
cd "$(dirname "$0")"
./scripts/setup.sh
export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 PYTHONPATH=solver
.venv/bin/python -m ctr.search
node web/scripts/compare.ts
.venv/bin/python scripts/readme_figures.py
