set -eu
ln -sf ../master-v31/Source.png Source.png
ln -sf ../master-v31/Macro.png Macro.png
ln -sf ../master-v3/hm08.obj hm08.obj
ln -sf ../master-v3/young.target young.target
ln -sf ../master-v21/Front.webp Front.webp
ln -sf ../master-v21/Reference.webp Reference.webp
cat ../master-v4/V4.glb.part* >Master-V4.glb
ln -sf ../master-v1/Master-A.glb Master-A.glb
NODE_PATH=../../web-chapter/node_modules ../../web-chapter/node_modules/.bin/esbuild viewer-src.js --bundle --format=esm --minify --outfile=viewer.js
ln -sf ../master-v4/V4.glb.part00 .;ln -sf ../master-v4/V4.glb.part01 .
