#!/usr/bin/env bash
# Recomputes every saved result, the solver comparison and the README figures.
set -euo pipefail
cd "$(dirname "$0")"
source scripts/runtime.sh
./scripts/setup.sh
export PYTHONPATH=solver
project_python -m ctr.search
project_python -m ctr.calibrate
project_python -m ctr.experiments
node web/scripts/compare.ts
project_python scripts/readme_figures.py
