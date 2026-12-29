#!/bin/sh
# Builds the site with the viewer and serves it on 4936: http://127.0.0.1:4936/ and /viewer. `--no-build` only serves. Stops only the server it started before.
cd "$(dirname "$0")/../.." || exit 1
mkdir -p review
[ "$1" = "--no-build" ] || VIEWER=1 LOCAL_SERVER=1 npx astro build --outDir review/site > review/build.log 2>&1 || { tail -30 review/build.log; exit 1; }
[ -f review/pid ] && kill "$(cat review/pid)" 2>/dev/null; sleep .4
HOST=127.0.0.1 PORT=4936 nohup node review/site/server/entry.mjs > review/serve.log 2>&1 < /dev/null &
echo $! > review/pid; sleep 1.2; curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4936/viewer
