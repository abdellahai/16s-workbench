#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
for d in "$PWD"/.build-tools/node-*/bin; do
  [ -d "$d" ] && export PATH="$d:$PATH"
done
if [ ! -d "node_modules" ]; then
  npm install
fi
npm start
