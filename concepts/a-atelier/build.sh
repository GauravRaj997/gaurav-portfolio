#!/bin/sh
# Tree-shakes and minifies three.js together with object.js. Needs esbuild on the path or in $ESBUILD.
cd "$(dirname "$0")" && T=../node_modules/three && "${ESBUILD:-esbuild}" object.js --bundle --minify --format=esm --outfile=object.min.js \
  --alias:three/addons/utils/BufferGeometryUtils.js=$T/examples/jsm/utils/BufferGeometryUtils.js --alias:three=$T/build/three.module.js
