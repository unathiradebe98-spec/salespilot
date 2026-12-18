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
import subprocess
import sys
import time
import urllib.error
import urllib.parse as U
import urllib.request as R
import uuid

assert os.environ.get("SP015_DISPOSABLE") == "1"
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

pg = {n:tool(n) for n in ("psql","pg_dump","pg_restore","pg_dumpall")}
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

target_container = None
bootstrap = None
def native(name, args, sql=None, database=source_db, capture=False, target=False):
    if target or database==target_db:
        assert target_container
        command=["docker","exec","-i","--user","postgres",
                 "-e","PGHOST=/tmp/sp014-socket","-e","PGPORT=57429",
                 "-e","PGUSER="+bootstrap,"-e","PGDATABASE="+database,
                 target_container,name,*args]
        env=dict(PATH=os.environ["PATH"],HOME=str(stage/"home"))
    else:
        command=[pg[name],*args]
        env=dict(pg_env,PGDATABASE=database)
    result=subprocess.run(command,input=sql,text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                          env=env,timeout=180)
    if result.returncode:
        lines=[l[:200] for l in result.stderr.splitlines() if "ERROR:" in l or "error:" in l]
        raise AssertionError(f"{name} process exit {result.returncode}; {lines[:2]}")
    return result.stdout if capture else None

def docker(*args,timeout=180):
    result=subprocess.run(["docker",*args],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                          env=dict(PATH=os.environ["PATH"],HOME=str(stage/"home")),timeout=timeout)
    if result.returncode:
        # Public image name / command only, no data or credentials.
        msg=[l[:200] for l in result.stderr.splitlines() if "error" in l.lower() or "failed" in l.lower()]
        raise AssertionError(f"docker {args[0]} exit {result.returncode}; {msg[:2]}")
    return result.stdout.strip()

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
check("RED: original genuine revoked bearer still reads before expiry",
      pre[0]==200 and bool(pre[1]) and payload["exp"]>time.time())
def claims(tok):
    c=tok.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(c+"="*((-len(c))%4)))
def app_acl():
    return sql("""SELECT jsonb_agg(jsonb_build_array(n.nspname,c.relname,c.relacl::text,pg_get_userbyid(c.relowner),c.relrowsecurity) ORDER BY n.nspname,c.relname)::text
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','app_private');""")
acl=app_acl()
guard=(repo/"tests/sp015/session-guard.sql").read_text()
rollback=(repo/"tests/sp015/session-guard-rollback.sql").read_text()
check("authenticated cannot directly read Auth sessions before guard",
      sql("SELECT has_table_privilege('authenticated','auth.sessions','SELECT')::text;")=="false")
def wait_status(tok, expected):
    for _ in range(30):
        result=rest("leads",tok,query={"select":"id"})
        if result[0]==expected: return result
        time.sleep(.5)
    raise AssertionError(f"gateway configuration reload did not produce HTTP {expected}")
sql(guard)
check("GREEN: revoked bearer refused before original expiry",wait_status(token,401)[0]==401 and payload["exp"]>time.time())
check("guard leaves application relation ACLs, ownership and RLS unchanged",app_acl()==acl)
check("no direct Auth session disclosure grant",
      sql("SELECT has_table_privilege('authenticated','auth.sessions','SELECT')::text;")=="false")
check("anonymous read still cannot see leads",(lambda r:r[0] in (401,403) or (r[0]==200 and r[1]==[]))(rest("leads",query={"select":"id"})))
check("another active user's workspace unchanged",len(ok("active other",rest("leads",X,query={"select":"id"})))==1)
active=login(emails["owner"]); device=login(emails["owner"])
O=active["access_token"]; T=device["access_token"]
check("new authentic owner session retains exact scoped rows",{x["id"] for x in ok("active owner",rest("leads",O,query={"select":"id"}))}=={L,D,L2})
guard_private=http("GET",api+"/rest/v1/rpc/session_is_current",headers={"apikey":key,"Authorization":"Bearer "+O,"Accept-Profile":"sp015_session_guard"})
denied("new guard schema not exposed",guard_private,(401,403,404,406))
check("active owner permission queue unchanged",readiness(O,rid)=="Blocked" and readiness(O,fresh)=="Ready")
ok("actual second global logout",auth("logout?scope=global",method="POST",token=O))
for revoked in (O,T):
    for table,method,query,data in (
        ("leads","GET",{"select":"id"},None),
        ("leads","PATCH",{"id":"eq."+L},{"business_name":"Forbidden after logout"}),
        ("pilot_queue","GET",{"select":"id"},None),
        ("rpc/set_workspace_member_role","POST",None,{"target_organization":A,"target_user":uids["seller"],"new_role":"admin"})):
        denied("revoked unexpired bearer "+method+" "+table,rest(table,revoked,method,query,data),(401,))
    check("replay checks occurred before bearer expiry",claims(revoked)["exp"]>time.time())
check("revoked writes and RPC left contacts and role unchanged",
      sql(f"SELECT business_name FROM leads WHERE id='{L}';")=="Synthetic stop" and
      sql(f"SELECT role FROM memberships WHERE organization_id='{A}' AND user_id='{uids['seller']}';")=="consultant")
for session in (active,device):
    denied("guard does not weaken genuine refresh revocation",auth("token?grant_type=refresh_token",{"refresh_token":session["refresh_token"]}))
O=login(emails["owner"])["access_token"]
check("fresh login recovers after guarded logout",len(ok("fresh login",rest("leads",O,query={"select":"id"})))==3)
check("unrelated active seller retains role and access",len(ok("active seller",rest("leads",S,query={"select":"id"})))==3)
# The first logout test also provides a true red/green rollback rehearsal.
sql(rollback)
check("isolated rollback restores the exact prior auth API behavior",wait_status(T,200)[0]==200 and claims(T)["exp"]>time.time())
check("rollback removes only candidate schema and leaves existing ACL untouched",sql("SELECT to_regnamespace('sp015_session_guard') IS NULL;")=="t" and app_acl()==acl)
sql(guard)
check("reapply immediately blocks the same revoked bearer",wait_status(T,401)[0]==401 and claims(T)["exp"]>time.time())
check("reapply preserves fresh authenticated access",len(ok("fresh after reapply",rest("leads",O,query={"select":"id"})))==3)

# Native custom archive, roles-only capture, checksum, independent target cluster.
# No privilege changes in source. Roles replayed only into a fresh cluster via its own
# fixture-only superuser; target uses a mode-0700 Unix socket and no TCP listener.
def signature(database):
    return sql("""BEGIN; SET LOCAL search_path=pg_catalog; SELECT jsonb_build_object(
    'auth_user_count',(select count(*) from auth.users),
    'sessions',(select count(*) from auth.sessions),
    'auth_users',(select jsonb_agg(to_jsonb(u) order by id) from auth.users u),
    'auth_sessions',(select jsonb_agg(to_jsonb(s) order by id) from auth.sessions s),
    'events',(select jsonb_agg(to_jsonb(e) order by id) from public.pilot_events e),
    'memberships',(select jsonb_agg(to_jsonb(m) order by organization_id,user_id) from public.memberships m),
    'leads',(select jsonb_agg(to_jsonb(l) order by id) from public.leads l),
    'requests',(select jsonb_agg(to_jsonb(r) order by id) from public.pilot_requests r),
    'suppression',(select count(*) from app_private.pilot_contact_suppression),
    'rls',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app_private') and c.relrowsecurity),
    'acl',(select jsonb_agg(jsonb_build_array(n.nspname,c.relname,c.relacl::text,pg_get_userbyid(c.relowner)) order by n.nspname,c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app_private') and c.relkind in ('r','v')),
    'semantic_acl',(select jsonb_agg(jsonb_build_array(n.nspname,c.relname,pg_get_userbyid(c.relowner),
       (select jsonb_agg(jsonb_build_array(grantor_name,grantee_name,privilege_type,is_grantable)
            order by grantor_name,grantee_name,privilege_type,is_grantable)
        from (select pg_get_userbyid(a.grantor)::text as grantor_name,
              case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee)::text end as grantee_name,
              a.privilege_type,a.is_grantable
          from aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a) privileges))
       order by n.nspname,c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace
       where n.nspname in ('public','app_private') and c.relkind in ('r','v')),
    'policies',(select jsonb_agg(jsonb_build_array(schemaname,tablename,policyname,permissive,
       (select jsonb_agg(role_name order by role_name) from unnest(roles) role_name),cmd,qual,with_check)
       order by schemaname,tablename,policyname) from pg_policies where schemaname in ('public','app_private')),
    'constraints',(select jsonb_agg(jsonb_build_array(n.nspname, c.conname, c.conrelid::regclass::text, pg_get_constraintdef(c.oid), c.convalidated) order by n.nspname,c.conname,c.conrelid::regclass::text)
       from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname in ('public','app_private'))
    )::text; ROLLBACK;""",database)
# No auth requests during snapshot and restore; do not persist private output.
before=signature(source_db)
bootstrap=sql("SELECT rolname FROM pg_roles WHERE oid=10 AND rolsuper;")
assert re.fullmatch(r"[a-z_][a-z0-9_]*",bootstrap),"Unexpected source bootstrap role"
db_owner=sql("SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database();")
assert re.fullmatch(r"[a-z_][a-z0-9_]*",db_owner)
check("source bootstrap identity and database owner independently identified",bool(bootstrap and db_owner))
def roles_signature(database,target=False):
    return native("psql",["-X","-v","ON_ERROR_STOP=1","-Atq"],"""SELECT jsonb_build_object('roles',(SELECT jsonb_agg(jsonb_build_array(rolname,rolsuper,rolbypassrls,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolconnlimit,rolvaliduntil,rolconfig) ORDER BY rolname) FROM pg_roles),'membership',(SELECT jsonb_agg(jsonb_build_array(a.rolname,b.rolname,c.rolname,m.admin_option,m.inherit_option,m.set_option) ORDER BY a.rolname,b.rolname,c.rolname) FROM pg_auth_members m JOIN pg_roles a ON a.oid=m.roleid JOIN pg_roles b ON b.oid=m.member JOIN pg_roles c ON c.oid=m.grantor))::text;""",database,True,target).strip()
role_before=roles_signature(source_db)
archive=stage/"fictional-db.dump"
roles=stage/"fictional-roles.sql"
native("pg_dump",["--format=custom","--file",str(archive)])
native("pg_dumpall",["--roles-only","--no-role-passwords","--file",str(roles)])
assert archive.stat().st_size>0 and roles.stat().st_size>0
# initdb already creates the original bootstrap role at OID 10. Replace only its
# exact CREATE statement with an assertion; retain every grant and attribute.
role_text=roles.read_text()
line=f"CREATE ROLE {bootstrap};"
assert role_text.splitlines().count(line)==1,"Unexpected bootstrap CREATE syntax, stop"
role_checksum=hashlib.sha256(role_text.encode()).hexdigest()
roles.write_text(role_text.replace(line, f"DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE oid=10 AND rolname='{bootstrap}' AND rolsuper) THEN RAISE EXCEPTION 'bootstrap mismatch'; END IF; END $$;", 1))
check("role replay changes only duplicate bootstrap CREATE; all role grants retained",
      roles.read_text().replace(f"DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE oid=10 AND rolname='{bootstrap}' AND rolsuper) THEN RAISE EXCEPTION 'bootstrap mismatch'; END IF; END $$;",line,1)==role_text)

checksum=hashlib.sha256(archive.read_bytes()).hexdigest()
index=native("pg_restore",["--list",str(archive)],capture=True)
check("native custom dump contains genuine Auth and privacy/application data",
      all(x in index for x in ("TABLE DATA auth users","TABLE DATA auth sessions","TABLE DATA public leads","TABLE DATA app_private pilot_contact_suppression")))
check("separate restore target absent from source cluster", sql(f"select count(*) from pg_database where datname='{target_db}';")=="0")
# A raw native initdb attempt aborted. Use matching official upstream Supabase
# Postgres image from the generated lock, in a different network-disabled container.
# No source privileges changed; no database network port or host mount.
lock=json.loads((stage/"project/supabase/supabase.lock").read_text())
image=lock["services"]["database"]["resolved"]["upstreamImage"]
assert image=="supabase/postgres:17.12.0.009", "Unexpected source database image version; stop"
check("GitHub runner Docker engine is available",bool(docker("version","--format","{{.Server.Version}}")))
docker("pull",image,timeout=300)
digests=json.loads(docker("image","inspect","--format","{{json .RepoDigests}}",image))
digest=next((x for x in digests if x.startswith("supabase/postgres@sha256:")),None)
assert digest and re.fullmatch(r"supabase/postgres@sha256:[0-9a-f]{64}",digest)
print("RESTORE IMAGE",digest,flush=True)
target_container="sp014-restore-"+uuid.uuid4().hex[:12]
started=False
try:
    docker("run","-d","--network","none","--name",target_container,"--user","postgres",
           "--entrypoint","/bin/sh",digest,"-c","umask 077; sleep 900")
    started=True
    inspection=json.loads(docker("inspect",target_container))[0]
    check("independent restore container has no network, published ports or host mounts",
          inspection["HostConfig"]["NetworkMode"]=="none"
          and not inspection["HostConfig"].get("PortBindings")
          and not any(m["Type"]=="bind" for m in inspection["Mounts"]))
    version=docker("exec","--user","postgres",target_container,"postgres","--version")
    check("target PostgreSQL version matches native source", "17.12" in version)
    docker("exec","--user","postgres",target_container,"/bin/sh","-ec",
           "umask 077; mkdir -m 700 /tmp/sp014-socket; initdb -D /tmp/sp014-data -U \"$1\" --auth=trust --no-locale -E UTF8","sh",bootstrap)
    preload=sql("SHOW shared_preload_libraries;")
    assert re.fullmatch(r"[A-Za-z0-9_, .-]*",preload),"Unexpected preload config"
    config="\nlisten_addresses = ''\nshared_preload_libraries = '"+preload+"'\n"
    if "pg_cron" in preload:
        config+="cron.database_name = '"+target_db+"'\n"
    docker("exec","--user","postgres",target_container,"/bin/sh","-ec",
           "printf '%s' \"$1\" >> /tmp/sp014-data/postgresql.conf; pg_ctl -D /tmp/sp014-data -l /tmp/sp014-target.log -o \"-h '' -k /tmp/sp014-socket -p 57429\" start -w","sh",config)
    target_binding=native("psql",["-X","-v","ON_ERROR_STOP=1","-Atq"],f"SELECT (current_user='{bootstrap}' AND (SELECT oid FROM pg_roles WHERE rolname=current_user)=10 AND inet_server_addr() IS NULL AND current_setting('listen_addresses')='')::text;","template1",True,True).strip()
    check("independent target preserves bootstrap identity and Unix socket only",target_binding=="true")
    docker("cp",str(roles),target_container+":/tmp/sp014-roles.sql")
    docker("cp",str(archive),target_container+":/tmp/sp014-backup.dump")
    docker("exec","--user","0",target_container,"/bin/sh","-ec",
           "chown postgres:postgres /tmp/sp014-roles.sql /tmp/sp014-backup.dump; chmod 600 /tmp/sp014-roles.sql /tmp/sp014-backup.dump")
    native("psql",["-X","-v","ON_ERROR_STOP=1","--single-transaction","-f","/tmp/sp014-roles.sql"],database="template1",target=True)
    check("restored full role attributes and original grantor/admin/inherit/set membership graph",roles_signature("template1",True)==role_before)
    native("psql",["-X","-v","ON_ERROR_STOP=1","-c",f'CREATE DATABASE "{target_db}" OWNER "{db_owner}" TEMPLATE template0'],database="template1",target=True)
    native("pg_restore",["--exit-on-error","--single-transaction","--dbname",target_db,"/tmp/sp014-backup.dump"],database=target_db)
    restored=signature(target_db)
    src_sig,dst_sig=json.loads(before),json.loads(restored)
    different=sorted(k for k in src_sig if src_sig[k]!=dst_sig.get(k))
    print("RESTORE SIGNATURE differing field names:",",".join(different) or "none",flush=True)
    if "acl" in different:
        source_acl={(x[0],x[1]):x[2:] for x in src_sig["acl"]}
        restored_acl={(x[0],x[1]):x[2:] for x in dst_sig["acl"]}
        print("RESTORE raw ACL differing relation names:",",".join(".".join(k) for k in sorted(source_acl.keys()|restored_acl.keys()) if source_acl.get(k)!=restored_acl.get(k)),flush=True)
    if "semantic_acl" in different:
        source_acl={(x[0],x[1]):x[2:] for x in src_sig["semantic_acl"]}
        restored_acl={(x[0],x[1]):x[2:] for x in dst_sig["semantic_acl"]}
        print("RESTORE semantic ACL differing relation names:",",".join(".".join(k) for k in sorted(source_acl.keys()|restored_acl.keys()) if source_acl.get(k)!=restored_acl.get(k)),flush=True)
    for diffkey in ("constraints","policies"):
        if diffkey in different:
            only_source=[x for x in src_sig[diffkey] if x not in dst_sig[diffkey]]
            only_target=[x for x in dst_sig[diffkey] if x not in src_sig[diffkey]]
            # Metadata from known public synthetic application schema; no row data.
            print("RESTORE metadata source-only",diffkey,json.dumps(only_source),flush=True)
            print("RESTORE metadata target-only",diffkey,json.dumps(only_target),flush=True)
    # ACL array ordering is not privilege semantics. Require every grantor,
    # grantee, privilege, grant option, owner, row, policy and constraint equal.
    check("native archive restored original role/ACL semantics, Auth, records, policies and constraints",
          set(different).issubset({"acl"}))
    if "acl" in different:
        check("raw ACL representation differs but exact effective grant graph is identical",src_sig["semantic_acl"]==dst_sig["semantic_acl"])
    check("source snapshot still unchanged after restoration",signature(source_db)==before)
    check("restored database has original database owner",sql("SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database();",target_db)==db_owner)
    guard_metadata="""SELECT jsonb_agg(jsonb_build_array(p.proname,pg_get_userbyid(p.proowner),p.prosecdef,p.proconfig,pg_get_functiondef(p.oid),
      (SELECT jsonb_agg(jsonb_build_array(pg_get_userbyid(a.grantor),CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END,a.privilege_type,a.is_grantable)
      ORDER BY pg_get_userbyid(a.grantor),CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END,a.privilege_type,a.is_grantable)
      FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a))
      ORDER BY p.proname)::text FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='sp015_session_guard';"""
    check("restored session guard code owner and exact execution grants match",sql(guard_metadata)==sql(guard_metadata,target_db))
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
    snapshot_session=claims(O)
    assert snapshot_session["exp"]>time.time()
    def restored_guard(claim):
        encoded=json.dumps(claim,separators=(",",":")).replace("'","''")
        return sql(f"BEGIN; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims','{encoded}',true); SELECT sp015_session_guard.session_is_current(); ROLLBACK;",target_db).splitlines()[-1]
    check("restored genuine snapshot session passes guard before post-snapshot revocation",restored_guard(snapshot_session)=="t")
    # Keep the snapshot owner bearer for proof of post-snapshot revocation risk.
    ok("post-snapshot fictional withdrawal in source",event(O,A,L2,"Stop contact"))
    # A direct stop closes an existing open permission as Withdrawn; a stopped alias remains Blocked.
    check("source late stop requires restore reconciliation",readiness(O,fresh)=="Withdrawn" and as_restored(uids["owner"],f"SELECT readiness FROM pilot_queue WHERE id='{fresh}'")=="Ready")
    sql(f"BEGIN; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','{uids['owner']}',true); INSERT INTO pilot_events(organization_id,lead_id,kind) VALUES('{A}','{L2}','Stop contact'); COMMIT;",target_db)
    check("reconciled restored withdrawal is explicitly Withdrawn, not Ready",as_restored(uids["owner"],f"SELECT readiness FROM pilot_queue WHERE id='{fresh}'")=="Withdrawn")
    ok("actual source logout after snapshot",auth("logout?scope=global",method="POST",token=O))
    check("post-snapshot logout denies source bearer",rest("leads",O,query={"select":"id"})[0]==401)
    check("RED: blind restoration would resurrect post-snapshot revoked session",restored_guard(snapshot_session)=="t" and snapshot_session["exp"]>time.time())
    # Fail-closed disaster recovery procedure, *only* in the disconnected target:
    # discard all copied session and refresh state rather than resurrect credentials.
    # No source Auth changes beyond the legitimate synthetic logout.
    sql("BEGIN; DELETE FROM auth.refresh_tokens; DELETE FROM auth.sessions; COMMIT;",target_db)
    check("restored session and refresh tokens removed from isolated recovery target",sql("SELECT (NOT EXISTS(SELECT 1 FROM auth.sessions) AND NOT EXISTS(SELECT 1 FROM auth.refresh_tokens))::text;",target_db)=="true")
    check("GREEN: restored revoked bearer no longer passes guard",restored_guard(snapshot_session)=="f")
    check("recovery cleanup preserves synthetic users and reconciled withdrawal",sql("SELECT count(*) FROM auth.users;",target_db)==str(src_sig["auth_user_count"]) and as_restored(uids["owner"],f"SELECT readiness FROM pilot_queue WHERE id='{fresh}'")=="Withdrawn")
    print("BACKUP SHA256",checksum,flush=True)
finally:
    if started:
        docker("rm","-f","-v",target_container)
    archive.unlink(missing_ok=True); roles.unlink(missing_ok=True)
check("separate synthetic restore container removed, never created in source",
      target_container not in docker("ps","-a","--format","{{.Names}}").splitlines()
      and sql(f"select count(*) from pg_database where datname='{target_db}';")=="0")

print("ACCEPTANCE COMPLETE — genuine scoped Auth, PostgREST, session semantics and native synthetic DB restoration",flush=True)
