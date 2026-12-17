set -eu
for ext in glb blend; do
 cat V4.$ext.part* >Master-V4.$ext
done
sha256sum -c hash.txt
