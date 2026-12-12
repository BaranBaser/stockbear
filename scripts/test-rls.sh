#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
image=postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73
container=$(docker run --rm --detach --network none --env POSTGRES_HOST_AUTH_METHOD=trust "$image")
trap 'docker stop "$container" >/dev/null 2>&1 || true' EXIT

for attempt in {1..30}; do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -q; then
    break
  fi
  if [[ "$attempt" == 30 ]]; then
    docker logs "$container" >&2
    exit 1
  fi
  sleep 1
done

psql_local() {
  docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 "$@"
}

psql_local <<'SQL'
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
grant usage on schema auth to authenticated;
SQL

psql_local < supabase/migrations/20261207000100_owner_data.sql
psql_local < supabase/migrations/20261207000100_owner_data.sql
psql_local < supabase/tests/owner_data.sql
echo "PostgreSQL RLS smoke passed."
