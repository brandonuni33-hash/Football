set -eu
sh pack.sh
python -m http.server 8137 --bind 127.0.0.1 >/tmp/filmserver 2>&1 &
pid=$!
trap 'kill "$pid" || true' EXIT
node film.mjs
ffmpeg -v error -y -framerate 24 -i frames/%04d.jpg -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -movflags faststart STP-Master-A.mp4
