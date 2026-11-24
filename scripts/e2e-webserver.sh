#!/usr/bin/env bash
# next start en 127.0.0.1 cuelga requests en macOS/Node; usar 0.0.0.0 y health en 127.0.0.1.
set -euo pipefail

BIND_HOST="${E2E_BIND_HOST:-0.0.0.0}"
PORT="${E2E_PORT:-3000}"

if [[ ! -d .next ]]; then
  echo "[e2e-webserver] No hay .next — ejecutando build…"
  npm run build
fi

echo "[e2e-webserver] next start --hostname ${BIND_HOST} --port ${PORT}"
exec npx next start --hostname "${BIND_HOST}" --port "${PORT}"
