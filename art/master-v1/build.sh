set -eu
cd "$(dirname "$0")"
python sculpt.py
blender -t 6 -b --python-exit-code 1 -P atelier.py
