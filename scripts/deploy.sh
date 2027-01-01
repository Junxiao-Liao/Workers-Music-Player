#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "=== Workers Music Player: deploy ==="

# 1. Build frontend
echo "[1/3] Building frontend..."
(cd "${ROOT_DIR}" && npm ci && npm run build -w workers-music-player-frontend)
echo "       Done."
echo ""

# 2. Apply database migrations
echo "[2/3] Applying D1 migrations..."
(cd "${ROOT_DIR}/backend" && WRANGLER_LOG_PATH=.wrangler/logs npm run db:migrate)
echo "       Done."
echo ""

# 3. Deploy worker + assets
echo "[3/3] Deploying worker and assets..."
(cd "${ROOT_DIR}/backend" && WRANGLER_LOG_PATH=.wrangler/logs npm run deploy)
echo "       Done."
echo ""

echo "=== Deploy complete ==="
