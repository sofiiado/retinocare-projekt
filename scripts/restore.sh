#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1

if [ $# -ne 2 ]; then
  echo "Użycie: $0 <plik_bazy.dump> <plik_zdjec.tar.gz>" >&2
  exit 1
fi
DB_FILE="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
UPLOADS_DIR="$(cd "$(dirname "$2")" && (pwd -W 2>/dev/null || pwd))"
UPLOADS_FILE="$(basename "$2")"
[ -s "$DB_FILE" ] || { echo "Brak pliku $DB_FILE" >&2; exit 1; }
[ -s "$UPLOADS_DIR/$UPLOADS_FILE" ] || { echo "Brak pliku $2" >&2; exit 1; }

cd "$(dirname "$0")/.."
read -r -p "To nadpisze obecną bazę i zdjęcia. Wpisz TAK, aby kontynuować: " answer
[ "$answer" = "TAK" ] || { echo "Przerwano."; exit 1; }

echo "Zatrzymuję backend…"
docker compose stop backend

echo "Przywracam bazę…"
docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < "$DB_FILE"

echo "Przywracam zdjęcia…"
docker compose run --rm --no-deps -T -v "$UPLOADS_DIR:/backup" --entrypoint sh backend \
  -c "find /code/uploads -mindepth 1 -delete && tar xzf /backup/$UPLOADS_FILE -C /code/uploads"

echo "Uruchamiam backend…"
docker compose start backend
echo "Gotowe."
