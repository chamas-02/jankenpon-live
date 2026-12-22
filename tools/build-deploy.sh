#!/bin/sh
# Rebuild deploy/ (the folder published to Vercel) from the project sources.
# GUESTS picks the guest list the deployed site starts with:
#   empty (default)  no names: whoever opens the site pastes a list with S, kept only in their browser
#   demo             the 20 made-up names in data/guests.demo.js
#   real             data/guests.js (the site is public; vercel.json only asks search engines not to index it)
# Usage:  [GUESTS=empty|demo|real] sh tools/build-deploy.sh   then   cd deploy && npx vercel deploy --prod
set -eu
cd "$(dirname "$0")/.."

mkdir -p deploy/css deploy/js deploy/data deploy/fonts deploy/video
cp index.html deploy/
cp css/*.css deploy/css/
cp js/*.js deploy/js/
case "${GUESTS:-empty}" in
  real)  cp data/guests.js deploy/data/guests.js; echo "WARNING: publishing the REAL guest list (data/guests.js)." ;;
  demo)  cp data/guests.demo.js deploy/data/guests.js ;;
  empty) printf '%s\n' '/* No guest list is published. Press S in the game to paste one: it stays in that browser only. */' 'window.GUEST_LIST = ``;' > deploy/data/guests.js ;;
  *)     echo "GUESTS must be empty, demo or real" >&2; exit 1 ;;
esac
rsync -a --delete fonts/ deploy/fonts/

# Only the clips the page actually references (not drafts or video/source/).
for v in $(grep -o 'src="video/[^"]*"' index.html | sed 's/^src="//; s/"$//'); do
  cp "$v" deploy/video/
done

echo "deploy/ is up to date. Publish with:  cd deploy && npx vercel deploy --prod"
