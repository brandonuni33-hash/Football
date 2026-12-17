set -eu
blender -t 5 -b ../master-v41/Master-V41.blend --python-exit-code 1 -P make.py
python count.py
blender -t 5 -b Master-V42.blend --python-exit-code 1 -P geometry.py -- diagnosis.json
