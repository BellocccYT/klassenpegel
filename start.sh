#!/usr/bin/env sh
# Klassenpegel lokal starten (macOS / Linux)
cd "$(dirname "$0")" || exit 1
PORT="${PORT:-8080}"
echo "Klassenpegel läuft auf http://localhost:$PORT"
echo "Mit Strg+C beenden."
if command -v python3 >/dev/null 2>&1; then
  (sleep 1; command -v open >/dev/null 2>&1 && open "http://localhost:$PORT"; command -v xdg-open >/dev/null 2>&1 && xdg-open "http://localhost:$PORT") &
  python3 -m http.server "$PORT"
elif command -v python >/dev/null 2>&1; then
  python -m http.server "$PORT"
else
  echo "Bitte Python 3 installieren oder einen anderen lokalen Webserver nutzen."
  exit 1
fi
