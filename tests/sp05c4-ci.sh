#!/usr/bin/env bash
set -euo pipefail
# Standard public GitHub runner: disposable native PostgreSQL, no secrets or
# network access to either Supabase project. Database exists only for this job.
cd "$(dirname "$0")/.."
sudo systemctl start postgresql
sudo -u postgres createdb salespilot_sp05c4_ci
sql=(sudo -u postgres psql -X -v ON_ERROR_STOP=1 -qAt -d salespilot_sp05c4_ci)
"${sql[@]}" -c "select version()"
"${sql[@]}" -f tests/sp05c4-ci-fixture.sql
"${sql[@]}" -f supabase/migrations/20261218194836_sp05c4_pilot_directory_contract.sql
"${sql[@]}" -f tests/sp05c4-directory-contract.sql
"${sql[@]}" -f tests/sp05c4-race-setup.sql
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"${sql[@]}" -f tests/sp05c4-race-worker.sql >"$tmp/first" &
first=$!
sleep 0.25
"${sql[@]}" -f tests/sp05c4-race-worker.sql >"$tmp/second" &
second=$!
wait "$first"
wait "$second"
cat "$tmp/first" "$tmp/second"
python3 - "$tmp/first" "$tmp/second" <<'PY'
import sys
from datetime import datetime
from pathlib import Path
rows=[]
for f in sys.argv[1:]:
    lines=[line.split("|") for line in Path(f).read_text().splitlines() if line.startswith(("created|","duplicate|"))]
    assert len(lines)==1, lines
    status,pid,start,end=lines[0]
    rows.append((status,int(pid),datetime.fromisoformat(start),datetime.fromisoformat(end)))
a,b=rows
assert {a[0],b[0]}=={"created","duplicate"},rows
assert a[1]!=b[1],rows
assert max(a[2],b[2])<min(a[3],b[3]),f"Workers did not overlap: {rows}"
print("Independent overlapping native PostgreSQL sessions: one created, one duplicate")
PY
test "$("${sql[@]}" -c "select count(*) from public.leads where created_by='c4050000-0000-4000-8000-000000000003' and email='sp05c4-race@example.test'")" = 1
"${sql[@]}" -f tests/sp05c4-race-cleanup.sql
test "$("${sql[@]}" -c "select count(*) from public.leads")" = 0
test "$("${sql[@]}" -c "select count(*) from public.organizations")" = 0
test "$("${sql[@]}" -c "select count(*) from auth.users")" = 0
echo "Native CI fixture cleanup verified"
"${sql[@]}" -f tests/sp05c4-migration-rollback.sql
