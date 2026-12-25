#!/bin/sh
# Review helper: builds, then captures the homepage. sh scripts/shoot.sh <name> [capture arguments]
set -e
n=$1; shift
npm run build:local > review/build.log 2>&1 || { tail -30 review/build.log; exit 1; }
node scripts/capture.ts http://127.0.0.1:4351 review/captures/work "$@" --name "$n"
