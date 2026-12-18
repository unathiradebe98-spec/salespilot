// Reconstruct application schema from a metadata-only catalog capture, not data.
// Never run the output against a non-disposable database. Input remains private.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const ident = s => '"' + s.replaceAll('"','""') + '"';
const qualified = (s,n) => ident(s)+'.'+ident(n);
const privileges = {a:'INSERT',r:'SELECT',w:'UPDATE',d:'DELETE',D:'TRUNCATE',x:'REFERENCES',t:'TRIGGER',m:'MAINTAIN',X:'EXECUTE',U:'USAGE',C:'CREATE'};
function aclSql(acl, target, column) {
  const output=[];
  for (const entry of acl || []) {
    const [role, codes] = entry.split('='); const bits=codes.split('/')[0];
    if(role==='postgres') continue;
    for(const code of bits) {
      assert.ok(privileges[code], 'Unsupported privilege: '+code);
      output.push('GRANT '+privileges[code]+(column?' ('+ident(column)+')':'')+' ON '+target+' TO '+(role?ident(role):'PUBLIC')+';');
    }
  }
  return output;
}
function build(c) {
  const sql=["SET ROLE postgres;","SET search_path TO public;","CREATE SCHEMA auth;","CREATE SCHEMA app_private;","CREATE SCHEMA extensions;","CREATE EXTENSION pgcrypto WITH SCHEMA extensions;",
    "CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}', email text, email_confirmed_at timestamptz);",
    // Auth gateway contract only, not a GoTrue implementation.
    "CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.sub', true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;",
    "GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;","GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;",
    "SET check_function_bodies=off;"];
  for(const r of c.relations.filter(r=>r.kind==='r')) {
    const cols=c.columns.filter(x=>x.schema===r.schema&&x.table===r.name);
    for(const a of cols) assert.ok(!a.identity&&!a.generated,'Unexpected generated column');
    sql.push('CREATE TABLE '+qualified(r.schema,r.name)+' ('+cols.map(a=>ident(a.column)+' '+a.type+(a.default!==null?' DEFAULT '+a.default:'')+(a.not_null?' NOT NULL':'')).join(',')+');');
  }
  for(const r of c.relations) assert.ok(['r','v'].includes(r.kind),'Unsupported relation '+r.kind);
  for(const k of [...c.constraints.filter(k=>k.kind!=='f'),...c.constraints.filter(k=>k.kind==='f')]) sql.push('ALTER TABLE '+qualified(k.schema,k.table)+' ADD CONSTRAINT '+ident(k.name)+' '+k.def+';');
  for(const i of c.indexes) if(!c.constraints.some(k=>k.schema===i.schema&&k.table===i.table&&k.name===i.name)) sql.push(i.def+';');
  for(const f of c.functions) sql.push(f.def+';');
  for(const v of c.views){const r=c.relations.find(r=>r.schema===v.schema&&r.name===v.name);sql.push('CREATE VIEW '+qualified(v.schema,v.name)+(r.options?.length?' WITH ('+r.options.join(',')+')':'')+' AS '+v.def);}
  for(const r of c.relations.filter(r=>r.kind==='r')){if(r.rls)sql.push('ALTER TABLE '+qualified(r.schema,r.name)+' ENABLE ROW LEVEL SECURITY;');if(r.force_rls)sql.push('ALTER TABLE '+qualified(r.schema,r.name)+' FORCE ROW LEVEL SECURITY;');}
  for(const p of c.policies) sql.push('CREATE POLICY '+ident(p.policyname)+' ON '+qualified(p.schemaname,p.tablename)+' AS '+p.permissive+' FOR '+p.cmd+' TO '+p.roles.map(r=>r==='public'?'PUBLIC':ident(r)).join(',')+(p.qual?' USING ('+p.qual+')':'')+(p.with_check?' WITH CHECK ('+p.with_check+')':'')+';');
  for(const t of c.triggers){assert.equal(t.enabled,'O');sql.push(t.def+';');}
  for(const g of c.schema_grants){const target='SCHEMA '+ident(g.schema);sql.push('REVOKE ALL ON '+target+' FROM PUBLIC,anon,authenticated,service_role;');sql.push(...aclSql(g.acl.filter(s=>!s.startsWith('pg_database_owner=')),target));}
  for(const g of c.grants){const target='TABLE '+qualified(g.schema,g.table);sql.push('REVOKE ALL ON '+target+' FROM PUBLIC,anon,authenticated,service_role;');sql.push(...aclSql(g.acl,target));}
  for(const g of c.column_acl||[])sql.push(...aclSql(g.acl,'TABLE '+qualified(g.schema,g.table),g.column));
  for(const f of c.functions)if(f.acl){const target='FUNCTION '+qualified(f.schema,f.name)+'('+f.signature+')';sql.push('REVOKE ALL ON '+target+' FROM PUBLIC,anon,authenticated,service_role;');sql.push(...aclSql(f.acl,target));}
  // Match the postgres-created public-object defaults, not Supabase-admin internals.
  for(const d of c.default_acl.filter(d=>d.owner==='postgres'&&d.schema==='public')) {
    const kind={r:'TABLES',S:'SEQUENCES',f:'FUNCTIONS'}[d.kind];
    for (const role of ['anon','authenticated','service_role']) {
      sql.push('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON '+kind+' FROM '+role+';');
    }
    for(const entry of d.acl.filter(e=>!e.startsWith('postgres='))){
      const [role,codes]=entry.split('=');
      for(const code of codes.split('/')[0])sql.push('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT '+privileges[code]+' ON '+kind+' TO '+ident(role)+';');
    }
    if(d.kind==='f') sql.push('ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;');
  }
  sql.push('SET check_function_bodies=on; RESET ROLE;');
  return sql.join('\n')+'\n';
}
module.exports={build};
if(require.main===module) {if(process.env.SP012_DISPOSABLE!=='1') throw Error('Disposable confirmation required');process.stdout.write(build(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))));}
