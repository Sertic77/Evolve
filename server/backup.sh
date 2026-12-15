#!/usr/bin/env bash
# Copia de seguridad diaria de la base de datos de Evolve (SQLite dentro del contenedor).
# Usa ".backup" de SQLite, que es seguro aunque el servidor esté escribiendo.
set -euo pipefail
DIR="${BACKUP_DIR:-$(dirname "$0")/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$DIR"
TS=$(date +%Y%m%d-%H%M)
docker exec evolve-api sqlite3 /data/evolve.db ".backup '/data/backup-tmp.db'"
docker cp evolve-api:/data/backup-tmp.db "$DIR/evolve-$TS.db"
docker exec evolve-api rm -f /data/backup-tmp.db
gzip -f "$DIR/evolve-$TS.db"
find "$DIR" -name 'evolve-*.db.gz' -mtime +"$KEEP_DAYS" -delete
echo "Copia creada: $DIR/evolve-$TS.db.gz"
