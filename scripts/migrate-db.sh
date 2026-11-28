#!/usr/bin/env bash
# Move the Payload database from Neon to the Postgres container on the VPS.
#
#   NEON_URI='postgres://...neon.tech/...?sslmode=require' ./scripts/migrate-db.sh check
#   NEON_URI=...                                          ./scripts/migrate-db.sh dump
#                                                          ./scripts/migrate-db.sh restore
#   NEON_URI=...                                          ./scripts/migrate-db.sh verify
#
# pg_dump runs inside a postgres image so the client version always matches the
# server — a 16 client against a 17 server refuses to dump.
set -euo pipefail

cd "$(dirname "$0")/.."

PG_TAG="${POSTGRES_TAG:-17-alpine}"
DUMP_FILE="${DUMP_FILE:-neon.dump}"

# On the VPS the stack (and its .env) lives outside the synced working tree.
# Locally, restore into the dev stack with:
#   COMPOSE="docker compose -f docker-compose.dev.yml" ./scripts/migrate-db.sh restore
STACK_DIR="${STACK_DIR:-/opt/justaudit}"
if [ -z "${COMPOSE:-}" ]; then
  if [ -f "$STACK_DIR/docker-compose.yml" ]; then
    COMPOSE="docker compose -f $STACK_DIR/docker-compose.yml --project-directory $STACK_DIR"
  else
    COMPOSE="docker compose"
  fi
fi

# Dumps live beside the stack, not inside the working tree — CI rsyncs that
# tree with --delete and would wipe them.
if [ -d "$STACK_DIR" ]; then
  BACKUP_DIR="${BACKUP_DIR:-$STACK_DIR/backup}"
else
  BACKUP_DIR="${BACKUP_DIR:-$PWD/backup}"
fi

need_neon_uri() {
  : "${NEON_URI:?set NEON_URI to the Neon connection string}"
}

# Tables worth eyeballing after the restore. Payload prefixes nothing, so these
# are the collection slugs as they land in Postgres.
COUNT_TABLES=(users media services certificates projects pages submissions announcements)

row_counts() {
  local psql_cmd=("$@")
  for t in "${COUNT_TABLES[@]}"; do
    local n
    n=$("${psql_cmd[@]}" -tAc "select count(*) from \"$t\"" </dev/null 2>/dev/null || echo "-")
    printf '  %-18s %s\n' "$t" "$n"
  done
}

case "${1:-}" in
  check)
    need_neon_uri
    echo "Neon server version:"
    docker run --rm "postgres:$PG_TAG" psql "$NEON_URI" -tAc "select version()"
    echo
    echo "Database size:"
    docker run --rm "postgres:$PG_TAG" psql "$NEON_URI" \
      -tAc "select pg_size_pretty(pg_database_size(current_database()))"
    echo
    echo "Row counts on Neon:"
    row_counts docker run --rm "postgres:$PG_TAG" psql "$NEON_URI"
    echo
    echo "If the server version above is newer than POSTGRES_TAG ($PG_TAG),"
    echo "bump POSTGRES_TAG in .env before restoring — a dump never restores"
    echo "into an older major version."
    ;;

  dump)
    need_neon_uri
    mkdir -p "$BACKUP_DIR"
    docker run --rm -v "$BACKUP_DIR:/backup" "postgres:$PG_TAG" \
      pg_dump --format=custom --no-owner --no-privileges --verbose \
              --dbname "$NEON_URI" --file "/backup/$DUMP_FILE"
    ls -lh "$BACKUP_DIR/$DUMP_FILE"
    ;;

  restore)
    [ -f "$BACKUP_DIR/$DUMP_FILE" ] || { echo "no dump at $BACKUP_DIR/$DUMP_FILE — run 'dump' first"; exit 1; }
    $COMPOSE up -d postgres
    $COMPOSE exec -T postgres sh -c 'until pg_isready -U payload -d justaudit; do sleep 1; done' </dev/null
    docker cp "$BACKUP_DIR/$DUMP_FILE" "$($COMPOSE ps -q postgres):/tmp/$DUMP_FILE"
    # --clean --if-exists makes the restore repeatable: run it again after a
    # second Neon dump to pick up content edited during the cutover window.
    $COMPOSE exec -T postgres \
      pg_restore --username payload --dbname justaudit \
                 --no-owner --no-privileges --clean --if-exists \
                 "/tmp/$DUMP_FILE"
    echo "Row counts on the VPS:"
    row_counts $COMPOSE exec -T postgres psql -U payload -d justaudit
    ;;

  verify)
    need_neon_uri
    echo "Neon:"
    row_counts docker run --rm "postgres:$PG_TAG" psql "$NEON_URI"
    echo "VPS:"
    row_counts $COMPOSE exec -T postgres psql -U payload -d justaudit
    ;;

  *)
    sed -n '2,12p' "$0"
    exit 1
    ;;
esac
