set -eu
for ext in glb blend; do
 cat V43.$ext.part* >Master-V43.$ext
done
sha256sum -c hash.txt
