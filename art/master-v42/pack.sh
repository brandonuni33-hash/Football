set -eu
for i in Front.webp Reference.webp; do ln -sf ../master-v21/$i .; done
ln -sf ../master-v31/Source.png .
ln -sf ../master-v41/V41.glb.part* .
ln -sf ../master-v41/Master-V41.glb .
ln -sf ../master-v1/Master-A.glb .
NODE_PATH=../../web-chapter/node_modules ../../web-chapter/node_modules/.bin/esbuild viewer-src.js --bundle --format=esm --minify --outfile=viewer.js
