#!/bin/bash
# launchd は最小限の PATH で起動するため、ここで node / icalBuddy の場所を明示する。
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"

DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR" || exit 1

# tsx で TypeScript を直接実行。標準出力/エラーは opener.log に追記する。
exec "$DIR/node_modules/.bin/tsx" src/main.ts >>"$DIR/opener.log" 2>&1
