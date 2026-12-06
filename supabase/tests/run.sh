#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bin="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1 || true)"
export PATH="${bin:+$bin:}$PATH"
dir="$(mktemp -d)"
trap 'pg_ctl -D "$dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
initdb -D "$dir/data" -U postgres >/dev/null 2>&1
pg_ctl -D "$dir/data" -o "-k $dir -c listen_addresses=''" -l "$dir/log" start >/dev/null
run() { psql -h "$dir" -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
run -f "$here/auth-stub.sql"
for migration in "$here"/../migrations/*.sql; do run -f "$migration"; done
run -At -f "$here/records.sql" | tail -1
