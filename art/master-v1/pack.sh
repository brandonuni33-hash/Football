set -eu
NODE_PATH=../../web-chapter/node_modules ../../web-chapter/node_modules/.bin/esbuild viewer-src.js --bundle --format=esm --minify --outfile=viewer.js
