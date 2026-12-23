#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo "======================================================================="
echo " Microbiome Days 2026 — Offline 16S Workbench Builder (macOS .dmg)"
echo "======================================================================="
bash scripts/build_offline_usb.sh
echo ""
echo "[SUCCESS] Your double-click macOS installer (.dmg) is ready in dist/!"
open dist/
read -n 1 -s -r -p "Press any key to close..."
