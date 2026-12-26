#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

feature_branch=codex/per-key-account-pinning
fork_branch="refs/remotes/origin/$feature_branch"
upstream_branch=refs/remotes/upstream/master

if [ -n "$(git status --porcelain --untracked-files=no)" ] ||
   git rev-parse --quiet --verify MERGE_HEAD >/dev/null; then
  echo "Commit tracked changes or finish the merge before running this script." >&2
  exit 1
fi

if [ "$(git remote get-url --push origin)" = "$(git remote get-url upstream)" ]; then
  echo "Set origin to your fork and upstream to the original repository." >&2
  exit 1
fi

git switch "$feature_branch"
git fetch origin "$feature_branch"
git fetch upstream master
git merge --ff-only "$fork_branch"

if ! git merge --no-edit "$upstream_branch"; then
  echo "Upstream merge stopped. Resolve and commit the merge, then run this script again." >&2
  exit 1
fi

candidate_commit=$(git rev-parse HEAD)
if [ "$candidate_commit" = "$(git rev-parse "$fork_branch")" ]; then
  echo "The fork branch is already up to date."
  exit 0
fi

npm install --no-package-lock --no-audit --no-fund
npm --prefix tests install --no-package-lock --no-audit --no-fund

check_data_dir=$(mktemp -d "${TMPDIR:-/tmp}/9router-sync.XXXXXXXX")
trap 'rm -rf -- "$check_data_dir"' EXIT
(
  cd tests
  DATA_DIR="$check_data_dir" ./node_modules/.bin/vitest run --testTimeout=20000 \
    unit/key-account-pins.test.js unit/key-access.test.js \
    unit/api-key-access-draft.test.js unit/key-access-migration.test.js \
    unit/key-access-handlers.test.js unit/codex-quota-recovery.test.js
)
DATA_DIR="$check_data_dir" NEXT_DIST_DIR=.next/fork-sync npm run build

gh_bin=$(command -v gh || true)
if [ -z "$gh_bin" ] && [ -x "$HOME/.local/bin/gh" ]; then
  gh_bin="$HOME/.local/bin/gh"
fi

if [ -n "$gh_bin" ] && "$gh_bin" auth status --hostname github.com --active >/dev/null 2>&1; then
  printf -v gh_helper '!%q auth git-credential' "$gh_bin"
  git -c credential.helper= -c "credential.helper=$gh_helper" push origin "$candidate_commit:refs/heads/$feature_branch"
else
  git push origin "$candidate_commit:refs/heads/$feature_branch"
fi

echo "Updated origin/$feature_branch."
