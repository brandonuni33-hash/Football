set -eu
sh build.sh > /tmp/build2 2>&1 || { tail -16 /tmp/build2; exit 1; }
python count.py
sh review.sh
