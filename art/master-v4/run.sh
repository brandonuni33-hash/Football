set -eu
sh pack.sh
python coords.py
blender -t 4 -b ../master-v21/Master-V21.blend --python-exit-code 1 -P make.py
python count.py
split -b 6500000 -d Master-V4.glb V4.glb.part
split -b 6500000 -d Master-V4.blend V4.blend.part
sha256sum Master-V4.* >hash.txt
sh review.sh
