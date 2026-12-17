set -eu
FAST=1 sh check.sh
blender -b Master-V21.blend -t 4 --python-exit-code 1 -P geometry.py -- diagnosis.json > /tmp/glog
head -12 /tmp/glog
