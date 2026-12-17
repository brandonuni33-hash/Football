set -eu
sh local.sh film.mjs
ffmpeg -v error -y -framerate 30 -i frames/%04d.jpg -frames:v 300 -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -movflags faststart STP-V43.mp4
