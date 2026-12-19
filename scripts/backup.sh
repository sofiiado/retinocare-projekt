#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1

cd "$(dirname "$0")/.."
DIR="${BACKUP_DIR:-backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DIR"
ABS_DIR="$(cd "$DIR" && (pwd -W 2>/dev/null || pwd))"

echo "[$(date '+%F %T')] Kopia bazy danych…"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$DIR/db_$STAMP.dump"

echo "[$(date '+%F %T')] Kopia zdjęć…"
docker compose run --rm --no-deps -T -v "$ABS_DIR:/backup" --entrypoint tar backend \
  czf "/backup/uploads_$STAMP.tar.gz" -C /code/uploads .

for f in "$DIR/db_$STAMP.dump" "$DIR/uploads_$STAMP.tar.gz"; do
  [ -s "$f" ] || { echo "BŁĄD: pusty plik $f" >&2; exit 1; }
done

find "$DIR" -name 'db_*.dump' -mtime "+$KEEP_DAYS" -delete
find "$DIR" -name 'uploads_*.tar.gz' -mtime "+$KEEP_DAYS" -delete

echo "[$(date '+%F %T')] Gotowe:"
ls -lh "$DIR/db_$STAMP.dump" "$DIR/uploads_$STAMP.tar.gz"
