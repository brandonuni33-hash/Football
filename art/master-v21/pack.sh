set -eu
ln -sf ../master-v2/Master-V2.glb Master-V2.glb
ln -sf ../master-v1/Master-A.glb Master-A.glb
NODE_PATH=../../web-chapter/node_modules ../../web-chapter/node_modules/.bin/esbuild viewer-src.js --bundle --format=esm --minify --outfile=viewer.js
