#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo "======================================================================="
echo " Microbiome Days 2026 — Offline 16S Workbench Builder (Linux AppImage)"
echo "======================================================================="
bash scripts/build_offline_usb.sh
echo ""
echo "[SUCCESS] Your double-click Linux .AppImage & .deb are ready in dist/!"
