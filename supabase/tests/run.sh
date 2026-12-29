#!/usr/bin/env bash
# Applies the migration to a scratch Postgres database and runs the RLS tests.
# Needs a local Postgres superuser; connection comes from the usual PG* variables.
set -euo pipefail
cd "$(dirname "$0")"
db=sideline_rls_test
dropdb --if-exists "$db" && createdb "$db"
psql -qX -v ON_ERROR_STOP=1 -d "$db" -f bootstrap.sql -f ../migrations/20261229000000_task_board.sql
psql -qX -d "$db" -o /dev/null -f rls.sql
dropdb "$db"
echo "RLS tests passed"
