set -eu
sh pack.sh
python -m http.server 8137 --bind 127.0.0.1 >/tmp/serv 2>&1 &
pid=$!
trap 'kill "$pid" || true' EXIT
node inspect.mjs
