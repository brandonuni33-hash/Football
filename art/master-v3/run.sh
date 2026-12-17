set -eu
sh pack.sh
python coords.py
blender -t 4 -b ../master-v21/Master-V21.blend --python-exit-code 1 -P make.py
python count.py
sh review.sh
