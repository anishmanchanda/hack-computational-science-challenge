#!/usr/bin/env bash
# Installs what is missing, then runs every automated test. Exits non-zero on any failure.
# Suites run side by side; each one's output is printed when it ends.
set -uo pipefail
cd "$(dirname "$0")"
source scripts/runtime.sh
./scripts/setup.sh || exit 1
LOGS=".cache/test-logs-$$"
mkdir "$LOGS" || exit 1
trap 'rm -rf "$LOGS"' EXIT
names=(); pids=()
start() { local n="$1"; shift; names+=("$n"); ("$@") >"$LOGS/$n" 2>&1 & pids+=($!); }
browser() {
  cd web && node node_modules/vite/bin/vite.js build --configLoader native --logLevel warn || return 1
  # Use an installed Chrome if there is one, else try an already-installed local Playwright browser.
  # Exit code 77 means no browser can start on this machine (locked-down sandboxes): reported as SKIPPED.
  if ! node scripts/can-launch.ts; then
    BUNDLED=1 node scripts/can-launch.ts || return 77
    export BUNDLED=1
  fi
  node node_modules/@playwright/test/cli.js test
}
start python project_python -m pytest -q tests
start readme project_python scripts/readme_figures.py --check
start types web/node_modules/@typescript/typescript-*/lib/tsc --noEmit -p web
start typescript bash -c 'cd web && node node_modules/vitest/vitest.mjs run --configLoader native --dir tests'
start browser browser
fail=0; skipped=0
for i in "${!pids[@]}"; do
  wait "${pids[$i]}"; code=$?
  if [ $code = 0 ]; then r=PASS; elif [ $code = 77 ] && [ "${names[$i]}" = browser ]; then r=SKIPPED; skipped=1; else r=FAIL; fail=1; fi
  echo "== ${names[$i]}: $r"; cat "$LOGS/${names[$i]}"
done
if [ $fail = 1 ]; then echo "TESTS FAILED"
elif [ $skipped = 1 ]; then echo "PASSED, BUT THE REAL-BROWSER TESTS DID NOT RUN: no browser can start here. Run ./test.sh on a normal machine."
else echo "ALL TESTS PASSED"; fi
exit $fail
