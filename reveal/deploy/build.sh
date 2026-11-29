#!/bin/sh
# Vercel build step for project joud-reveal (uploaded with the deployment, not run from git).
# Pulls reveal/site from GitHub at a pinned commit and serves it from public/.
set -eu
SHA=__COMMIT__   # replaced with the commit to deploy
rm -rf public && mkdir -p public
curl -fsSL "https://codeload.github.com/AmrShaar13006/joud-bird-vr/tar.gz/$SHA" | tar -xz -C public --strip-components=3 "joud-bird-vr-$SHA/reveal/site"
test -f public/index.html
test -f public/sw.js
echo "reveal site @ $SHA"
find public -type f | sort
