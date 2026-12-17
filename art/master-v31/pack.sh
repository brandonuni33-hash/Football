set -eu
ln -sf ../master-v3/hm08.obj hm08.obj
ln -sf ../master-v3/young.target young.target
ln -sf ../master-v21/Front.webp Front.webp
ln -sf ../master-v21/Reference.webp Reference.webp
ln -sf ../master-v3/Master-V3.glb Master-V3.glb
ln -sf ../master-v1/Master-A.glb Master-A.glb
NODE_PATH=../../web-chapter/node_modules ../../web-chapter/node_modules/.bin/esbuild viewer-src.js --bundle --format=esm --minify --outfile=viewer.js
