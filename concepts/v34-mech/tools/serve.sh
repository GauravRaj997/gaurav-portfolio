#!/bin/sh
# Builds (with the viewer) and serves on 4936. Only the server started here before is stopped.
cd "$(dirname "$0")/.." || exit 1
[ "$1" = "--no-build" ] || PROTOTYPE=1 LOCAL_SERVER=1 npx astro build > .cache/build.log 2>&1 || { tail -30 .cache/build.log; exit 1; }
[ -f .cache/pid ] && kill "$(cat .cache/pid)" 2>/dev/null; sleep .4
HOST=127.0.0.1 PORT=4936 nohup node dist/server/entry.mjs > .cache/serve.log 2>&1 < /dev/null &
echo $! > .cache/pid; sleep 1; curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4936/prototype/g-transformation
