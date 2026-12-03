#!/bin/sh
# Rebuild deploy/ (the folder published to Vercel) from the project sources.
# By default the real guest list never leaves this machine: deploy/ gets data/guests.demo.js instead.
# REAL_GUESTS=1 publishes data/guests.js (the site is public; vercel.json only asks search engines not to index it).
# Usage:  [REAL_GUESTS=1] sh tools/build-deploy.sh   then   cd deploy && npx vercel deploy --prod
set -eu
cd "$(dirname "$0")/.."

mkdir -p deploy/css deploy/js deploy/data deploy/fonts deploy/video
cp index.html deploy/
cp css/*.css deploy/css/
cp js/*.js deploy/js/
if [ "${REAL_GUESTS:-0}" = 1 ]; then
  cp data/guests.js deploy/data/guests.js
  echo "WARNING: publishing the REAL guest list (data/guests.js)."
else
  cp data/guests.demo.js deploy/data/guests.js
fi
rsync -a --delete fonts/ deploy/fonts/

# Only the clips the page actually references (not drafts or video/source/).
for v in $(grep -o 'src="video/[^"]*"' index.html | sed 's/^src="//; s/"$//'); do
  cp "$v" deploy/video/
done

echo "deploy/ is up to date. Publish with:  cd deploy && npx vercel deploy --prod"
