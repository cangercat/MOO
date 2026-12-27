#!/bin/sh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Please install Node.js 20 or newer from https://nodejs.org/ and reopen MOO."
  exit 1
fi
exec node scripts/connect.mjs codex --profile local --view
