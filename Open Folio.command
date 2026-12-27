#!/bin/zsh
set -eu
cd "${0:A:h}"
if ! command -v node >/dev/null && [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
  source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
fi
if ! command -v node >/dev/null || ! node -e 'process.exit(parseInt(process.versions.node) < 22 ? 1 : 0)'; then
  echo 'Install Node.js 22 or newer, then double-click Open Folio.command again.'
  exit 1
fi
if [[ ! -d node_modules ]]; then
  npm ci
fi
url=$(node launch.js)
open "$url"
