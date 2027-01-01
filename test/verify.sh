#!/usr/bin/env bash
# GitHub-hosted, clean Scoop checkout. Keep the Pi install outside the package.
set -euo pipefail
test ! -e node_modules && test ! -L node_modules || exit 1
pi_home=$(mktemp -d)
trap 'rm -f node_modules; rm -rf "$pi_home"' EXIT
npm install --prefix "$pi_home" --ignore-scripts --no-audit --no-fund --no-save \
  @earendil-works/pi-coding-agent@1.12.0
export PATH="$pi_home/node_modules/.bin:$PATH"
ln -s "$pi_home/node_modules" node_modules
npm test
npm run smoke -- "$@"
