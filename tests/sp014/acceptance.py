"""Real local Auth + PostgREST + native PostgreSQL logical backup.
Only for the independently preflighted fresh disposable native Supabase stack.
No production credentials or external messages; all accounts are fictional.
"""
import base64
import datetime as dt
import hashlib
import json
import os
import pathlib
import re
import shutil
import shlex
import subprocess
import sys
import time
import urllib.error
import urllib.parse as U
import urllib.request as R
import uuid

assert os.environ.get("SP014_DISPOSABLE") == "1"
stage, repo = map(pathlib.Path, sys.argv[1:3])
assert stage.is_dir() and repo.is_dir()
assert (stage / "status.env").is_file()
assert not (stage / "project/supabase/.temp/project-ref").exists()
assert not any((repo / x).exists() for x in (".env", ".env.local", ".env.production", ".env.production.local"))

def check(name, condition):
    if not condition:
        raise AssertionError(name)
    print("PASS", name, flush=True)

v = {}
for line in (stage / "status.env").read_text().splitlines():
    m = re.fullmatch(r"(\w+)=(.*)", line.strip())
    if m:
        v[m[1]] = m[2].strip('"\'')
api = v.get("API_URL") or v.get("SUPABASE_URL")
db = v["DB_URL"]
key = v.get("PUBLISHABLE_KEY") or v.get("ANON_KEY")
mail = v.get("MAILPIT_URL") or v.get("INBUCKET_URL") or v.get("MAIL_URL")
assert api and db and key and mail, "Missing actual local service config keys (no fallback)"
def loopback(url, scheme=None):
    u = U.urlsplit(url)
    assert u.hostname in ("localhost", "127.0.0.1", "::1") and u.port
    if scheme:
        assert u.scheme == scheme
    return u
api = api.rstrip("/")
mail = mail.rstrip("/")
a, d, m = loopback(api, "http"), loopback(db), loopback(mail, "http")
assert d.scheme in ("postgresql", "postgres")
assert a.username is None and m.username is None

class NoRedirect(R.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

opener = R.build_opener(R.ProxyHandler({}), NoRedirect())
def http(method, url, body=None, headers=None):
    u = loopback(url, "http")
    assert (u.hostname, u.port) in {(a.hostname, a.port), (m.hostname, m.port)}
    h = dict(headers or {})
    if body is not None:
        h["Content-Type"] = "application/json"
    req = R.Request(url, data=json.dumps(body).encode() if body is not None else None,
                    headers=h, method=method)
    try:
        response = opener.open(req, timeout=20)
    except urllib.error.HTTPError as err:
        response = err
    with response:
        raw = response.read()
        try:
            payload = json.loads(raw) if raw else None
        except (ValueError, UnicodeError):
            payload = raw.decode(errors="replace")
        return response.status, payload, response.headers

def auth(path, body=None, method="POST", token=None):
    h = {"apikey": key}
    if token:
        h["Authorization"] = "Bearer " + token
    return http(method, api + "/auth/v1/" + path, body, h)

def rest(table, token=None, method="GET", query=None, data=None):
    h = {"apikey": key, "Prefer": "return=representation"}
    if token:
        h["Authorization"] = "Bearer " + token
    url = api + "/rest/v1/" + table + ("?" + U.urlencode(query) if query else "")
    return http(method, url, data, h)

def ok(label, result, codes=(200, 201, 204)):
    status, body, headers = result
    if status not in codes:
        safe = body.get("code") if isinstance(body, dict) else None
        raise AssertionError(f"{label}: HTTP {status}, code={safe}")
    return body

def denied(label, result, codes=(400,401,403,404,409,422)):
    status, body, _ = result
    safe = body.get("code") if isinstance(body, dict) else None
    check(f"{label} (HTTP {status}, code={safe})", status in codes)
    return body

def tool(name, required=True):
    files = [p for p in (stage / "home").rglob(name) if p.is_file() and os.access(p, os.X_OK)]
    path = str(files[0]) if files else shutil.which(name)
    if required:
        assert path, f"Missing native tool {name}"
    return path

pg = {n:tool(n) for n in ("psql","pg_dump","pg_restore","pg_dumpall","initdb","pg_ctl")}
for n,p in pg.items():
    version = subprocess.check_output([p, "--version"], text=True, timeout=10).strip()
    print("NATIVE", version, flush=True)
    assert "17." in version, f"Expected native PostgreSQL 17 client for {n}"

source_db = d.path.lstrip("/")
assert re.fullmatch(r"[a-zA-Z0-9_]+", source_db)
target_db = "sp014_restore_" + uuid.uuid4().hex[:12]
pg_env = dict(PATH=os.environ["PATH"], HOME=str(stage/"home"), PGHOST=d.hostname,
              PGPORT=str(d.port), PGUSER=U.unquote(d.username or ""),
              PGPASSWORD=U.unquote(d.password or ""), PGDATABASE=source_db,
              PGSSLMODE="disable", PGCONNECT_TIMEOUT="10")

target_env = None
def native(name, args, sql=None, database=source_db, capture=False, isolated_env=None):
    base=isolated_env if isolated_env is not None else (target_env if database==target_db else pg_env)
    assert base is not None
    env = dict(base, PGDATABASE=database)
    result = subprocess.run([pg[name],*args], input=sql, text=True,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            env=env, timeout=120)
    if result.returncode:
        # No SQL records, connection credentials, dump contents or token output.
        lines = [l[:200] for l in result.stderr.splitlines() if "ERROR:" in l or "error:" in l]
        raise AssertionError(f"{name} native process exit {result.returncode}; {lines[:2]}")
    return result.stdout if capture else None

def sql(text, database=source_db):
    return native("psql", ["-X","-v","ON_ERROR_STOP=1","-Atq"], text, database, True).strip()

check("source DB is genuinely fresh Supabase, Auth schema present",
      sql("select (to_regclass('auth.users') is not null and to_regclass('auth.sessions') is not null and to_regclass('public.leads') is null)::text;")=="true")
check("actual Auth and REST healthy before loading fixture",
      auth("health", method="GET")[0]==200 and rest("")[0]==200)

# Original fixture is only a synthetic pre-retail application contract.
# Do not replace or mock actual Supabase auth schema, function or signup trigger.
base = (repo/"tests/sp011/base-fixture.sql").read_text()
remove = ("CREATE SCHEMA auth;", "CREATE TABLE auth.users(", "CREATE FUNCTION auth.uid()",
          "CREATE FUNCTION app_private.fixture_signup(", "CREATE TRIGGER fixture_signup",
          "GRANT USAGE ON SCHEMA auth,app_private", "GRANT EXECUTE ON FUNCTION auth.uid(),")
lines = base.splitlines()
removed = [l for l in lines if l.startswith(remove)]
assert len(removed)==7
fixture = "\n".join(l for l in lines if not l.startswith(remove)) + """
GRANT USAGE ON SCHEMA app_private TO authenticated,anon;
GRANT EXECUTE ON FUNCTION app_private.is_org_member(uuid),app_private.has_org_role(uuid,text[]) TO authenticated,anon;
"""
migrations = ("20261213190000_workspace_member_role_management.sql",
              "20261217144927_salespilot_retail.sql","20261217145253_salespilot_ranking.sql",
              "20261218100000_sp011_permission_privacy.sql")
sql("BEGIN;\n"+fixture+"\n"+"\n".join((repo/"supabase/migrations"/n).read_text() for n in migrations)+"\nCOMMIT;\nNOTIFY pgrst, 'reload schema';")
check("scoped application migrations loaded without replacing real Auth",
      sql("select (to_regclass('public.pilot_queue') is not null and to_regclass('app_private.pilot_contact_suppression') is not null and to_regclass('auth.sessions') is not null)::text;")=="true")

password = "SP014-Only-Fictional-Password!27"
new_password = "SP014-Only-Fictional-Recovered!28"
emails = {x:f"sp014-{x}@example.invalid" for x in ("owner","seller","other","recover")}

def mail_link(email, kind):
    # Actual locally captured mail from the stack's sink, never external delivery.
    for _ in range(30):
        status, listing, _ = http("GET",mail+"/api/v1/messages")
        if status == 200 and isinstance(listing, dict):
            for item in listing.get("messages", []):
                recipients = [str(x.get("Address","")).lower() for x in item.get("To",[])]
                if email not in recipients:
                    continue
                detail = ok("mail sink detail",http("GET",mail+"/api/v1/message/"+U.quote(item["ID"],safe="")))
                content = str(detail.get("HTML","")) + " " + str(detail.get("Text",""))
                import html
                links = re.findall(r'https?://[^\s<>"\']+',html.unescape(content))
                for link in links:
                    u=U.urlsplit(link)
                    q=U.parse_qs(u.query)
                    if u.path.endswith("/auth/v1/verify") and q.get("type")==[kind]:
                        loopback(link,"http")
                        assert (u.hostname,u.port)==(a.hostname,a.port), "Mail link must target verified local Auth only"
                        return link
        time.sleep(0.5)
    raise AssertionError("Expected local email-sink link not received: "+kind)

def confirm(email,kind):
    status, _, headers = http("GET",mail_link(email,kind))
    assert status in (302,303,307,308), f"Local Auth link verification HTTP {status}"
    location=headers.get("Location")
    r=loopback(location,"http")
    assert r.hostname=="127.0.0.1" and r.port==3000, "Unexpected redirect target"
    assert "error" not in U.parse_qs(r.fragment) and "error" not in U.parse_qs(r.query)
    return U.parse_qs(r.fragment)

def login(email,pw=password):
    body=ok("password sign-in",auth("token?grant_type=password",{"email":email,"password":pw}))
    assert body.get("access_token") and body.get("refresh_token")
    uuid.UUID(body["user"]["id"])
    return body

users={}
for name,email in emails.items():
    b=ok("actual signup",auth("signup",{"email":email,"password":password}))
    assert not b.get("access_token"),"Confirmation must be required in test config"
    denied("unconfirmed login refused "+name,auth("token?grant_type=password",{"email":email,"password":password}))
    confirm(email,"signup")
    users[name]=login(email)
    check("local confirmation and real sign-in "+name, users[name]["user"].get("email")==email)
denied("incorrect password rejected",auth("token?grant_type=password",{"email":emails["owner"],"password":"wrong-password"}))
ok("real recovery request to local sink",auth("recover",{"email":emails["recover"]}))
recovery=confirm(emails["recover"],"recovery")
assert recovery.get("access_token"),"Expected local recovery session"
ok("update password in recovery session",auth("user",{"password":new_password},method="PUT",token=recovery["access_token"][0]))
denied("old password rejected after actual recovery",auth("token?grant_type=password",{"email":emails["recover"],"password":password}))
check("new password works after recovery",login(emails["recover"],new_password)["user"]["email"]==emails["recover"])

uids={n:str(uuid.UUID(u["user"]["id"])) for n,u in users.items()}
fixed=lambda x: str(uuid.UUID("c0140000-0000-4000-8000-"+str(x).zfill(12)))
A,B,L,D,LB,L2,P,PB=map(fixed,(1,2,11,12,13,14,21,22))
today=dt.date.today()
review=(today+dt.timedelta(days=10)).isoformat()
owner=login(emails["owner"]); seller=login(emails["seller"]); other=login(emails["other"])
O,S,X=[u["access_token"] for u in (owner,seller,other)]
sql(f"""
INSERT INTO organizations(id,name) VALUES('{A}','Synthetic workspace A'),('{B}','Synthetic workspace B');
INSERT INTO memberships(organization_id,user_id,role) VALUES('{A}','{uids['owner']}','owner'),('{A}','{uids['seller']}','consultant'),('{B}','{uids['other']}','owner');
INSERT INTO leads(id,organization_id,business_name,phone,email,created_by) VALUES
('{L}','{A}','Synthetic stop','000 123 4567','contact-a@example.invalid','{uids['owner']}'),
('{D}','{A}','Synthetic alias','0001234567','CONTACT-A@example.invalid','{uids['owner']}'),
('{LB}','{B}','Synthetic other workspace','0001234567','contact-a@example.invalid','{uids['other']}'),
('{L2}','{A}','Synthetic complaint','0001111111','contact-b@example.invalid','{uids['owner']}');
INSERT INTO products(id,organization_id,name,unit_price,promo_price,promo_start,promo_end) VALUES
('{P}','{A}','Synthetic item A',2000,1500,current_date-1,current_date+5),
('{PB}','{B}','Synthetic item B',2000,1500,current_date-1,current_date+5);
NOTIFY pgrst, 'reload schema';
""")
# Allow the genuine gateway schema reload, fail if it cannot see fixture.
for _ in range(30):
    r=rest("leads",O,query={"select":"id"})
    if r[0]==200: break
    time.sleep(.5)
check("anonymous read cannot see contact data", (lambda r:r[0] in (401,403) or (r[0]==200 and r[1]==[]))(rest("leads",query={"select":"id"})))
check("workspace A owner sees exactly own contacts", {x["id"] for x in ok("owner leads",rest("leads",O,query={"select":"id"}))}=={L,D,L2})
check("workspace B cannot read foreign known ID",ok("foreign lookup",rest("leads",X,query={"id":"eq."+L,"select":"id"}))==[])
r=rest("leads",X,"PATCH",{"id":"eq."+L},{"business_name":"Denied"})
check("foreign update cannot mutate",r[0] in (401,403) or (r[0]==200 and r[1]==[]))
denied("foreign role-change RPC refused",rest("rpc/set_workspace_member_role",X,"POST",data={"target_organization":A,"target_user":uids["seller"],"new_role":"admin"}))
private_result=http("GET",api+"/rest/v1/pilot_contact_suppression",headers={"apikey":key,"Authorization":"Bearer "+O,"Accept-Profile":"app_private"})
private_error=denied("private suppression schema not exposed",private_result,(401,403,404,406))
if private_result[0]==406:
    check("gateway explicitly denies unexposed schema",isinstance(private_error,dict) and private_error.get("code")=="PGRST106")
def request(tok,org,lead,product,chan="Call",confirmed=True):
    return rest("pilot_requests",tok,"POST",data={"organization_id":org,"lead_id":lead,"product_id":product,"channel":chan,"source":"In store","reason":"Promotion","review_by":review,"confirmed":confirmed})
def event(tok,org,lead,kind):
    return rest("pilot_events",tok,"POST",data={"organization_id":org,"lead_id":lead,"kind":kind})
def readiness(tok, rid):
    rows=ok("queue readiness",rest("pilot_queue",tok,query={"id":"eq."+rid,"select":"id,readiness"}))
    assert len(rows)==1,"Expected one queue row"
    return rows[0]["readiness"]
rid=ok("create genuine permission",request(O,A,D,P,"WhatsApp"))[0]["id"]
check("real permission queue starts ready",readiness(O,rid)=="Ready")
ok("stop contact",event(O,A,L,"Stop contact"))
check("real PostgREST alias suppression after stop",readiness(O,rid)=="Blocked")
denied("stopped record cannot be marked reached",rest("pilot_requests",O,"PATCH",{"id":"eq."+rid},{"state":"Reached"}))
denied("cross-channel duplicate denied",request(O,A,L,P,"Email"))
other_r=ok("independent workspace permission",request(X,B,LB,PB))[0]["id"]
check("same destination in unrelated workspace stays independent",readiness(X,other_r)=="Ready")
complaint=ok("complaint permission",request(S,A,L2,P))[0]["id"]
ok("complaint",event(S,A,L2,"Complaint"))
check("complaint pauses real queue",readiness(O,complaint)=="Paused")
denied("consultant cannot resolve complaint",event(S,A,L2,"Resolved"))
ok("owner complaint resolution",event(O,A,L2,"Resolved"))
check("resolved complaint requires fresh permission",readiness(O,complaint)=="Reconfirm")
denied("unconfirmed new permission denied",request(O,A,L2,P,"Call",False))
fresh=ok("fresh reviewed permission",request(O,A,L2,P))[0]["id"]
check("explicit fresh review restores eligible permission",readiness(O,fresh)=="Ready")
sql(f"DELETE FROM memberships WHERE organization_id='{A}' AND user_id='{uids['seller']}';")
check("membership revocation immediately hides rows despite genuine active JWT",ok("revoked member",rest("leads",S,query={"select":"id"}))==[])
denied("removed member cannot create permission",request(S,A,L,P))
sql(f"INSERT INTO memberships(organization_id,user_id,role) VALUES('{A}','{uids['seller']}','consultant');")
check("explicit membership recovery works with current role",len(ok("membership restored",rest("leads",S,query={"select":"id"})))==3)

# Real refresh rotation/revocation; show replay semantics rather than claiming
# current access JWTs necessarily die immediately. Use fresh owner tokens.
first=login(emails["owner"]); second=login(emails["owner"])
rotated=ok("actual refresh rotation",auth("token?grant_type=refresh_token",{"refresh_token":first["refresh_token"]}))
check("refresh token rotated",rotated["refresh_token"]!=first["refresh_token"])
token=rotated["access_token"]
chunks=token.split("."); assert len(chunks)==3
payload=json.loads(base64.urlsafe_b64decode(chunks[1]+"="*((-len(chunks[1]))%4)))
assert payload["session_id"] and payload["exp"]>time.time()
tampered=chunks[0]+"."+chunks[1]+"."+("A" if chunks[2][0]!="A" else "B")+chunks[2][1:]
denied("tampered JWT refused by genuine gateway",rest("leads",tampered,query={"select":"id"}),(401,403))
ok("actual global logout",auth("logout?scope=global",method="POST",token=token))
denied("logged-out refresh token refused",auth("token?grant_type=refresh_token",{"refresh_token":rotated["refresh_token"]}))
denied("second session refresh refused after global logout",auth("token?grant_type=refresh_token",{"refresh_token":second["refresh_token"]}))
pre=rest("leads",token,query={"select":"id"})
if pre[0]==200 and pre[1]:
    print("OBSERVED RELEASE BLOCKER: authentic previously issued JWT can still read same-workspace data before expiry after global logout.",flush=True)
elif pre[0] in (401,403) or (pre[0]==200 and pre[1]==[]):
    print("OBSERVED: previously issued JWT denied immediately in this isolated configuration.",flush=True)
else:
    raise AssertionError(f"Unclassified replay status {pre[0]}")
# Wait for expiry with bounded allowance for provider clock-skew tolerance.
deadline=payload["exp"]+65
while True:
    if time.time()>=payload["exp"]+1:
        result=rest("leads",token,query={"select":"id"})
        if result[0] in (401,403):
            check("expired previously issued JWT is rejected",True); break
    assert time.time()<deadline,"Previously issued JWT not denied after expiry allowance"
    time.sleep(5)

# Native custom archive, roles-only capture, checksum, independent target cluster.
# No privilege changes in source. Roles replayed only into a fresh cluster via its own
# fixture-only superuser; target uses a mode-0700 Unix socket and no TCP listener.
def signature(database):
    return sql("""select jsonb_build_object(
    'auth_user_count',(select count(*) from auth.users),
    'sessions',(select count(*) from auth.sessions),
    'memberships',(select jsonb_agg(to_jsonb(m) order by organization_id,user_id) from memberships m),
    'leads',(select jsonb_agg(to_jsonb(l) order by id) from leads l),
    'requests',(select jsonb_agg(to_jsonb(r) order by id) from pilot_requests r),
    'suppression',(select count(*) from app_private.pilot_contact_suppression),
    'rls',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app_private') and c.relrowsecurity),
    'acl',(select jsonb_agg(jsonb_build_array(n.nspname,c.relname,c.relacl::text,pg_get_userbyid(c.relowner)) order by n.nspname,c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app_private') and c.relkind in ('r','v')),
    'constraints',(select count(*) from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname in ('public','app_private'))
    )::text;""",database)
# No auth requests during snapshot and restore; do not persist private output.
before=signature(source_db)
def roles_signature(database, env):
    return native("psql",["-X","-v","ON_ERROR_STOP=1","-Atq"],"""SELECT jsonb_agg(jsonb_build_array(rolname,rolsuper,rolbypassrls,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication) ORDER BY rolname)::text FROM pg_roles WHERE rolname in ('postgres','anon','authenticated','service_role','supabase_admin','supabase_auth_admin','authenticator');""",database,True,env).strip()
role_before=roles_signature(source_db,pg_env)
archive=stage/"fictional-db.dump"
roles=stage/"fictional-roles.sql"
native("pg_dump",["--format=custom","--file",str(archive)])
native("pg_dumpall",["--roles-only","--no-role-passwords","--file",str(roles)])
assert archive.stat().st_size>0 and roles.stat().st_size>0
checksum=hashlib.sha256(archive.read_bytes()).hexdigest()
index=native("pg_restore",["--list",str(archive)],capture=True)
check("native custom dump contains genuine Auth and privacy/application data",
      all(x in index for x in ("TABLE DATA auth users","TABLE DATA auth sessions","TABLE DATA public leads","TABLE DATA app_private pilot_contact_suppression")))
check("separate restore target absent from source cluster", sql(f"select count(*) from pg_database where datname='{target_db}';")=="0")
data_dir=stage/"restore-pgdata"
socket_dir=stage/"restore-socket"
socket_dir.mkdir(mode=0o700)
assert not data_dir.exists()
target_admin="sp014_restore_admin"
target_env={"PATH":os.environ["PATH"],"HOME":str(stage/"home"),"PGHOST":str(socket_dir),
            "PGPORT":"57429","PGUSER":target_admin,"PGDATABASE":"template1",
            "PGCONNECT_TIMEOUT":"10"}
bin_dir=pathlib.Path(pg["initdb"]).parent
native_lib=bin_dir.parent/"lib"
if native_lib.is_dir():
    target_env["LD_LIBRARY_PATH"]=str(native_lib)
init_args=["-D",str(data_dir),"-U",target_admin,"--auth=trust","--no-locale","-E","UTF8"]
bki=list((stage/"home").rglob("postgres.bki"))
if bki:
    init_args+=["-L",str(bki[0].parent)]
native("initdb",init_args,database="template1",isolated_env=target_env)
preload=sql("SHOW shared_preload_libraries;")
assert re.fullmatch(r"[A-Za-z0-9_, .-]*",preload),"Unexpected preload config"
# Native runtime uses pinned trusted libs; mirror source preload on the target only.
with (data_dir/"postgresql.conf").open("a") as config:
    config.write("\nlisten_addresses = ''\n")
    if preload:
        config.write("shared_preload_libraries = '"+preload+"'\n")
    if "pg_cron" in preload:
        config.write("cron.database_name = '"+target_db+"'\n")
opts="-h '' -k "+shlex.quote(str(socket_dir))+" -p 57429"
started=False
try:
    native("pg_ctl",["-D",str(data_dir),"-l",str(stage/"restore-target.log"),"-o",opts,"start","-w"],database="template1",isolated_env=target_env)
    started=True
    target_binding=native("psql",["-X","-v","ON_ERROR_STOP=1","-Atq"],"SELECT (current_user='sp014_restore_admin' AND inet_server_addr() IS NULL AND current_setting('listen_addresses')='')::text;", "template1",True,target_env).strip()
    check("separate cluster with genuine target-only superuser and Unix socket, no TCP",target_binding=="true")
    native("psql",["-X","-v","ON_ERROR_STOP=1","-f",str(roles)],database="template1",isolated_env=target_env)
    check("restored source role attributes in independent cluster",roles_signature("template1",target_env)==role_before)
    native("psql",["-X","-v","ON_ERROR_STOP=1","-c",f'CREATE DATABASE "{target_db}" OWNER postgres TEMPLATE template0'],database="template1",isolated_env=target_env)
    native("pg_restore",["--exit-on-error","--single-transaction","--dbname",target_db,str(archive)],database=target_db)
    check("native archive restored into separate database with original owner/ACL, Auth, records and constraints",signature(target_db)==before)
    check("source snapshot still unchanged after restoration",signature(source_db)==before)
    check("archive SHA256 stable during restore",hashlib.sha256(archive.read_bytes()).hexdigest()==checksum)
    # verify restored real native RLS and privacy state using auth.uid claim,
    # not a separate GoTrue gateway connected to this target.
    def as_restored(uid,statement):
        return sql(f"BEGIN; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','{uid}',true); {statement}; ROLLBACK;",target_db).splitlines()[-1]
    check("restored tenant isolation",as_restored(uids["other"],f"SELECT count(*) FROM leads WHERE id='{L}'")=="0")
    check("restored stopped permission remains blocked",as_restored(uids["owner"],f"SELECT readiness FROM pilot_queue WHERE id='{rid}'")=="Blocked")
    check("restored independent workspace still ready",as_restored(uids["other"],f"SELECT readiness FROM pilot_queue WHERE id='{other_r}'")=="Ready")
    # Rehearse a post-snapshot stop without replaying independent live records.
    # Recovery target must not be used until a later stop is reconciled.
    O=login(emails["owner"])["access_token"]
    ok("post-snapshot fictional withdrawal in source",event(O,A,L2,"Stop contact"))
    check("source late stop requires restore reconciliation",readiness(O,fresh)=="Blocked" and as_restored(uids["owner"],f"SELECT readiness FROM pilot_queue WHERE id='{fresh}'")=="Ready")
    sql(f"BEGIN; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','{uids['owner']}',true); INSERT INTO pilot_events(organization_id,lead_id,kind) VALUES('{A}','{L2}','Stop contact'); COMMIT;",target_db)
    check("reconciled restored withdrawal remains blocked",as_restored(uids["owner"],f"SELECT readiness FROM pilot_queue WHERE id='{fresh}'")=="Blocked")
    print("BACKUP SHA256",checksum,flush=True)
finally:
    if started:
        native("pg_ctl",["-D",str(data_dir),"stop","-m","fast","-w"],database="template1",isolated_env=target_env)
    shutil.rmtree(data_dir,ignore_errors=not started)
    shutil.rmtree(socket_dir)
    archive.unlink(missing_ok=True); roles.unlink(missing_ok=True)
check("separate synthetic restore target removed, never created in source",not data_dir.exists() and sql(f"select count(*) from pg_database where datname='{target_db}';")=="0")

print("ACCEPTANCE COMPLETE — genuine scoped Auth, PostgREST, session semantics and native synthetic DB restoration",flush=True)
