set -eu
for ext in glb blend; do
 cat V41.$ext.part* >Master-V41.$ext
done
sha256sum -c hash.txt
