#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

feature_branch=codex/per-key-account-pinning
if [ "$(git branch --show-current)" != "$feature_branch" ] ||
   [ -n "$(git status --porcelain --untracked-files=no)" ] ||
   git rev-parse --quiet --verify MERGE_HEAD >/dev/null; then
  echo "Deploy from a clean checkout of $feature_branch." >&2
  exit 1
fi

docker compose version >/dev/null
git pull --ff-only origin "$feature_branch"
if [ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]; then
  echo "The checkout has commits that are not on the fork. Deploy from the published branch." >&2
  exit 1
fi

if [ ! -e .env ]; then
  jwt_secret=$(openssl rand -hex 32)
  dashboard_password=$(openssl rand -hex 20)
  api_key_secret=$(openssl rand -hex 32)
  machine_id_salt=$(openssl rand -hex 32)
  (
    umask 077
    set -o noclobber
    printf 'JWT_SECRET=%s\nINITIAL_PASSWORD=%s\nAPI_KEY_SECRET=%s\nMACHINE_ID_SALT=%s\n' \
      "$jwt_secret" "$dashboard_password" "$api_key_secret" "$machine_id_salt" > .env
  )
  echo "Created .env. INITIAL_PASSWORD is the password for the first dashboard login."
fi

export NINEROUTER_BUILD_REF
NINEROUTER_BUILD_REF=$(git rev-parse --short=12 HEAD)
compose=(docker compose -f docker-compose.yml -f docker-compose.fork.yml)
"${compose[@]}" up -d --build --wait --wait-timeout 180
"${compose[@]}" ps
