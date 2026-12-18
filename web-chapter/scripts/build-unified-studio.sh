#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
project="$PWD"
repository=$(git rev-parse --show-toplevel)
temporary=$(mktemp -d)
trap 'rm -rf "$temporary"' EXIT HUP INT TERM
astra=$(node -p "require('./studio/references.json').performanceStudio")
character=$(node -p "require('./studio/references.json').characterStudio")
for hash in "$astra" "$character"; do
 git -C "$repository" cat-file -e "$hash^{commit}" 2>/dev/null ||
  git -C "$repository" fetch --no-tags --depth=1 origin "$hash"
done
git -C "$repository" archive "$astra" performance domain state | tar -xf - -C "$temporary"
ln -s "$project/node_modules" "$temporary/performance/node_modules"
(cd "$temporary/performance" && node build.mjs --web "$temporary/built")
node scripts/fetch-stp-character.mjs studio/character-assets.json "$temporary/character"
node --import tsx scripts/verify-stp-registry.mjs
npm run build
node scripts/stage-stp-studio.mjs "$temporary/built" "$temporary/character" studio/character-assets.json
