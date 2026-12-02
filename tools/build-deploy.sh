#!/bin/sh
# Rebuild deploy/ (the folder published to Vercel) from the project sources.
# The real guest list never leaves this machine: deploy/ always gets data/guests.demo.js instead.
# Usage:  sh tools/build-deploy.sh   then   cd deploy && npx vercel deploy --prod
set -eu
cd "$(dirname "$0")/.."

mkdir -p deploy/css deploy/js deploy/data deploy/fonts deploy/video
cp index.html deploy/
cp css/*.css deploy/css/
cp js/*.js deploy/js/
cp data/guests.demo.js deploy/data/guests.js
rsync -a --delete fonts/ deploy/fonts/

# Only the clips the page actually references (not drafts or video/source/).
for v in $(grep -o 'src="video/[^"]*"' index.html | sed 's/^src="//; s/"$//'); do
  cp "$v" deploy/video/
done

echo "deploy/ is up to date. Publish with:  cd deploy && npx vercel deploy --prod"
