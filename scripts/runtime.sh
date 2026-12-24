# Run from the repository root. Keep tool and browser working files local.
mkdir -p .cache
export TMPDIR="$PWD/.cache" XDG_CACHE_HOME="$PWD/.cache" npm_config_cache="$PWD/.cache/npm"
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/browsers" OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
# Avoid canonicalizing ancestor directories on restricted filesystems.
export NODE_OPTIONS="${NODE_OPTIONS:-} --preserve-symlinks --preserve-symlinks-main"
project_python() {
  if .venv/bin/python -V >/dev/null 2>&1; then
    .venv/bin/python "$@"
  else
    # Some macOS profiles cannot resolve interpreter symlinks in a venv.
    local lib
    for lib in .venv/lib/python*/site-packages; do
      if [[ -d "$lib" ]]; then
        local exe="${lib%/site-packages}"
        PYTHONPATH="$PWD/$lib${PYTHONPATH:+:$PYTHONPATH}" "${exe##*/}" "$@"
        return
      fi
    done
    echo "No installed Python packages found" >&2
    return 1
  fi
}
