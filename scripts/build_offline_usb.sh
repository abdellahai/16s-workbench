#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

OS="$(uname -s)"
ARCH="$(uname -m)"

# Ensure a portable Node.js 20 + npm is available if npm is missing from PATH
if ! command -v npm >/dev/null 2>&1; then
  NODE_VER="v20.19.0"
  NODE_OS=$([ "$OS" = "Darwin" ] && echo "darwin" || echo "linux")
  NODE_ARCH=$([ "$ARCH" = "aarch64" ] || [ "$ARCH" = "arm64" ] && echo "arm64" || echo "x64")
  NODE_DIR="$ROOT_DIR/.build-tools/node-${NODE_VER}-${NODE_OS}-${NODE_ARCH}"
  if [ ! -x "$NODE_DIR/bin/npm" ]; then
    echo "=== [0/4] Bootstrapping portable Node.js ${NODE_VER} (npm not found on system) ==="
    mkdir -p "$ROOT_DIR/.build-tools"
    NODE_EXT=$([ "$NODE_OS" = "darwin" ] && echo "tar.gz" || echo "tar.xz")
    NODE_URL="https://nodejs.org/dist/${NODE_VER}/node-${NODE_VER}-${NODE_OS}-${NODE_ARCH}.${NODE_EXT}"
    if [ "$NODE_EXT" = "tar.xz" ]; then
      curl -fLs "$NODE_URL" | tar -xJ -C "$ROOT_DIR/.build-tools"
    else
      curl -fLs "$NODE_URL" | tar -xz -C "$ROOT_DIR/.build-tools"
    fi
  fi
  export PATH="$NODE_DIR/bin:$PATH"
fi

echo "=== [1/4] Downloading Micromamba ==="
mkdir -p runtime/bin
if [ "$OS" = "Darwin" ]; then
  PLATFORM=$([ "$ARCH" = "arm64" ] && echo "osx-arm64" || echo "osx-64")
else
  PLATFORM=$([ "$ARCH" = "aarch64" ] && echo "linux-aarch64" || echo "linux-64")
fi
if [ ! -x runtime/bin/micromamba ]; then
  curl -fLs "https://micro.mamba.pm/api/micromamba/${PLATFORM}/latest" | tar -xvj -C runtime/bin --strip-components=1 bin/micromamba
fi

echo "=== [2/4] Building offline Bash + R 4.4 + Python 3.11 runtime ==="
if [ "${REBUILD_ENV:-0}" = "1" ] || [ ! -x "$ROOT_DIR/runtime/microbiome2026/bin/Rscript" ]; then
  if [ "$OS" = "Darwin" ]; then
    # Use osx-64 for full Bioconda compatibility (incl. picrust2); runs natively on Intel and via Rosetta 2 on Apple Silicon
    ./runtime/bin/micromamba create -y --platform osx-64 -p "$ROOT_DIR/runtime/microbiome2026" -f env/environment.yml
  else
    ./runtime/bin/micromamba create -y -p "$ROOT_DIR/runtime/microbiome2026" -f env/environment.yml
  fi
else
  echo "Existing runtime/microbiome2026 found (set REBUILD_ENV=1 to rebuild from scratch)."
fi
"$ROOT_DIR/runtime/microbiome2026/bin/Rscript" env/install_r_extras.R

echo "=== [3/4] Installing Electron & rebuilding native PTY ==="
npm install
npx electron-rebuild -f -w node-pty || true

echo "=== [4/4] Packaging offline cross-platform installer ==="
# Use workspace disk for TMPDIR so large runtime packaging does not exhaust small /tmp tmpfs
export TMPDIR="$ROOT_DIR/.build-tmp"
mkdir -p "$TMPDIR"
trap 'rm -rf "$TMPDIR"' EXIT
if [ "$OS" = "Darwin" ]; then npm run dist:mac; else npm run dist:linux; fi
echo "DONE! Copy dist/ onto classroom USB drives."
