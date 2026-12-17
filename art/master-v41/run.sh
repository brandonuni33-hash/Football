set -eu
sh pack.sh
cat ../master-v4/V4.blend.part* >base.blend
blender -t 4 -b base.blend --python-exit-code 1 -P make.py
python count.py
split -b 6500000 -d Master-V41.glb V41.glb.part
split -b 6500000 -d Master-V41.blend V41.blend.part
sha256sum Master-V41.* >hash.txt
blender -t 4 -b Master-V41.blend -P geometry.py -- diagnosis.json
sh review.sh
