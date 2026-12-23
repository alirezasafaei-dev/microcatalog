#!/usr/bin/env bash
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/push-and-deploy.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
base="$tmp/case"
mkdir -p "$base/ops/deploy" "$tmp/bin"
cp "$script" "$base/ops/deploy/push-and-deploy.sh"
printf '%s\n' 'touch "$MC_TEST_MARKER"' > "$base/.env.vps"
export MC_TEST_MARKER="$tmp/consulted"
for bin in ssh scp rsync pnpm; do
  printf '%s\n' '#!/bin/sh' 'touch "$MC_TEST_MARKER"; exit 91' > "$tmp/bin/$bin"
  chmod +x "$tmp/bin/$bin"
done
export PATH="$tmp/bin:$PATH"
app="$base/ops/deploy/push-and-deploy.sh"
bash -n "$app"
bash "$app" --help | grep -q 'Usage:'
for mode in normal dry-run repeated; do
  args=(--env staging)
  if [[ "$mode" == dry-run ]]; then args+=(--dry-run); fi
  if [[ "$mode" == repeated ]]; then args+=(--env production --dry-run); fi
  if output="$(bash "$app" "${args[@]}" 2>&1)"; then
    echo "Expected staging to be rejected ($mode)" >&2; exit 1
  fi
  [[ ! -e "$MC_TEST_MARKER" ]] || { echo "Read VPS config or invoked a command for staging" >&2; exit 1; }
  grep -q 'isolated pilot' <<< "$output"
done
echo 'PASS: syntax, help, staging, dry-run and repeated --env reject before VPS config and commands'
