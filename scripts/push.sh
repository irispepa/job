#!/bin/sh
# Push main, wait for the deploy, and confirm the live site serves this build.
set -e
git push -q origin main; sha=$(git rev-parse HEAD); echo "pushed $(git log --oneline -1)"
id=""; for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do id=$(gh run list --workflow "Check and deploy" --commit "$sha" --limit 1 --json databaseId --jq '.[0].databaseId'); [ -n "$id" ] && break; sleep 5; done
[ -n "$id" ] || { echo "NO DEPLOY STARTED"; exit 1; }
gh run watch "$id" --exit-status >/dev/null 2>&1 || { echo "DEPLOY FAILED: $id"; gh run view "$id" --log-failed | grep -iE "FAIL|Error" | head -8; exit 1; }
want=$(ls dist/assets/index-*.js | head -1 | xargs basename); sleep 12
if curl -s "https://irispepa.github.io/job/?$sha" | grep -q "$want"; then echo "LIVE: $want"; else echo "Deployed, but the live page does not name $want yet"; fi
