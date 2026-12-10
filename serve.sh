#!/bin/sh
# Sert public/ sur http://localhost:8000 (fetch() exige http, pas file://)
cd "$(dirname "$0")/public" || exit 1
PORT="${1:-8000}"
echo "Explorateur : http://localhost:$PORT"
exec python3 -m http.server "$PORT" --bind 127.0.0.1
