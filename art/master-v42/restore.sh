set -eu
for ext in glb blend; do
 cat V42.$ext.part* >Master-V42.$ext
done
sha256sum -c hash.txt
