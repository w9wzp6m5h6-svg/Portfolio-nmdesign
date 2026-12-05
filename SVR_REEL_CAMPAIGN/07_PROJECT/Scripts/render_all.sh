#!/usr/bin/env bash
# SVR — BEYOND THE CANVAS — full rebuild: assets → sound → preview → docs → masters.
# Usage: ./07_PROJECT/Scripts/render_all.sh [--no-master]
set -euo pipefail
cd "$(dirname "$0")/../Code"
python3 -m reel.prepare
python3 -m reel.audio
python3 -m reel.render preview
python3 -m reel.docs
if [[ "${1:-}" != "--no-master" ]]; then
  SVR_WORKERS="${SVR_WORKERS:-3}" python3 -m reel.render master
fi
