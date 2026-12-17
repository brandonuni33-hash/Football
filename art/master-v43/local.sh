set -eu
python -m http.server 8430 --bind 127.0.0.1 >http.log 2>&1 &
pid=$!
trap 'kill "$pid" || true' EXIT
sleep .5
node "$@"
