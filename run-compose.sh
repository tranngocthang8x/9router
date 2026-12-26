#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

feature_branch=codex/per-key-account-pinning

docker compose version >/dev/null
git pull --ff-only origin "$feature_branch"
if [ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]; then
  echo "The checkout has commits that are not on the fork. Deploy from the published branch." >&2
  exit 1
fi


export NINEROUTER_BUILD_REF
NINEROUTER_BUILD_REF=$(git rev-parse --short=12 HEAD)
compose=(docker compose -f docker-compose.yml -f docker-compose.fork.yml)
"${compose[@]}" up -d --build --wait --wait-timeout 180
"${compose[@]}" ps
