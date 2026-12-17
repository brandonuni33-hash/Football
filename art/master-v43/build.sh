set -eu
blender -t 5 -b ../master-v42/Master-V42.blend --python-exit-code 1 -P make.py
python count.py
for ext in blend glb;do split -b 6500000 -d Master-V43.$ext V43.$ext.part; done
sha256sum Master-V43.* >hash.txt
blender -t 5 -b Master-V43.blend --python-exit-code 1 -P geometry.py -- diagnosis.json
