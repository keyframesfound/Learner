#!/bin/sh
# Pull, migrate, rebuild, restart. Run as developer; no root needed.
set -e
export PATH=/usr/lib/postgresql/16/bin:$PATH
cd /home/developer/learner
# The live tree is the source of truth for what is serving /learner, so anything
# uncommitted here must reach GitHub before this script resets the tree to it.
if [ -x ops/publish.sh ]; then
  ops/publish.sh "pre-deploy" || echo "publish: warning"
fi
git checkout -- . 2>/dev/null || true

git fetch --all -q
git reset --hard origin/main

DBURL=$(grep -m1 '^DATABASE_URL=' .env | cut -d= -f2- || true)
count() { psql "$DBURL" -tAc "$1" 2>/dev/null | tr -d ' '; }

# schema changes are idempotent; a failure here must not take the app down
if [ -n "$DBURL" ]; then
  psql "$DBURL" -q -v ON_ERROR_STOP=1 -f ops/migrate-ship.sql || echo "ship-migrate: warning"
  psql "$DBURL" -q -v ON_ERROR_STOP=1 -f db/migrate-prod.sql || echo "migrate: warning"

  # seeds fill what is missing and never touch what is there: the block inserts
  # have no dedupe, so an unconditional re-seed would duplicate every question
  if [ "$(count "select count(*) from modules where id = 'ict.e2c'")" = "0" ]; then
    psql "$DBURL" -q -v ON_ERROR_STOP=1 -f db/seed.sql || echo "seed: warning"
  fi
  if [ "$(count "select count(*) from lessons where module_id = 'sci.f2'")" = "0" ]; then
    psql "$DBURL" -q -v ON_ERROR_STOP=1 -f db/seed-f2.sql || echo "seed-f2: warning"
  fi
  # insert-if-empty per chapter: safe to run every deploy
  psql "$DBURL" -q -v ON_ERROR_STOP=1 -f db/seed-vocab.sql || echo "seed-vocab: warning"
  if [ "$(count "select count(*) from teachers")" = "0" ]; then
    psql "$DBURL" -q -v ON_ERROR_STOP=1 -f db/seed-teachers.sql || echo "seed-teachers: warning"
  fi
fi

npm ci --no-audit --no-fund
NEXT_TELEMETRY_DISABLED=1 npm run build
rm -rf .next/standalone/.next/static .next/standalone/public
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public 2>/dev/null || true
systemctl --user restart learner.service
sleep 2
curl -s -o /dev/null -w "learner: %{http_code}\n" http://127.0.0.1:3000/learner
