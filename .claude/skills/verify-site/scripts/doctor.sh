#!/usr/bin/env bash
# Read-only: is the instance on $PORT ours, serving this checkout, and worth driving?
set -u
PORT="${PORT:-8123}"
ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
fail() { echo "DOCTOR FAIL: $*"; exit 1; }
command -v node >/dev/null || fail "node not on PATH"
pid=$(pgrep -f "serve.mjs" -a | grep -E "PORT=$PORT|serve.mjs" | head -1 | cut -d' ' -f1)
code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/index.html") || true
[ "$code" = "200" ] || fail "http://127.0.0.1:$PORT/index.html answered '$code' (launch first)"
want=$(sha1sum "$ROOT/site/index.html" "$ROOT/dist/index.html" 2>/dev/null | cut -c1-40)
got=$(curl -s "http://127.0.0.1:$PORT/index.html" | sha1sum | cut -c1-40)
echo "$want" | grep -q "$got" || fail "port $PORT serves an index.html that matches neither site/ nor dist/ of $ROOT"
node -e "require.resolve('playwright')" 2>/dev/null || [ -e "$ROOT/node_modules/playwright" ] \
  || fail "playwright not resolvable: ln -sfn \"\$(npm root -g)/playwright\" node_modules/playwright"
echo "DOCTOR OK: port $PORT serves $ROOT (server pid ${pid:-unknown}), playwright resolvable"
