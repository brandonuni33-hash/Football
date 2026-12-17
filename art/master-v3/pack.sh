set -eu
ln -sf ../master-v21/Front.webp Front.webp
ln -sf ../master-v21/Reference.webp Reference.webp
ln -sf ../master-v21/Master-V21.glb Master-V21.glb
ln -sf ../master-v1/Master-A.glb Master-A.glb
NODE_PATH=../../web-chapter/node_modules ../../web-chapter/node_modules/.bin/esbuild viewer-src.js --bundle --format=esm --minify --outfile=viewer.js
