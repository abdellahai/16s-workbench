#!/data/data/com.termux/files/usr/bin/bash
# Optional Native Termux Setup (only if you want native Linux CLI + Python + R on Android; requires Wi-Fi once)
set -e
pkg update -y && pkg upgrade -y
pkg install -y python python-numpy python-scipy r-base git clang make
echo "Native Termux Linux + Python + R environment installed. Run: python3 pipelines/07_python_16s_viz_ml.py"
