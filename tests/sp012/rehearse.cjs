const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'),crypto=require('node:crypto'),{Client}=require('pg');
const {build}=require('./catalog-build.cjs');
const root=path.resolve(__dirname,'../..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const catalog=JSON.parse(fs.readFileSync(process.env.SP012_CATALOG,'utf8'));
if(process.env.SP012_DISPOSABLE!=='1')throw Error('Explicit disposable-cluster confirmation required');
const config={host:'127.0.0.1',port:Number(process.env.SP012_PORT||57421),user:process.env.SP012_USER||'agent',password:undefined};
const db='sp012_'+process.pid+'_'+Date.now(), restore=db+'_restore';
const q=(c,s,v)=>c.query(s,v);
const connect=async database=>{const c=new Client({...config,database});await c.connect();return c};
const id=n=>'c0120000-0000-4000-8000-'+String(n).padStart(12,'0');
const OWNER=id(1), SELLER=id(2), OTHER=id(3), INVITEE=id(4), UNCONFIRMED=id(5), MANAGER=id(6), LEAD=id(11), DUP=id(12), L2=id(13), ITEM=id(21), ITEM2=id(22);
const today="(now() at time zone 'Africa/Johannesburg')::date";
const candidate='supabase/migrations/20261218100000_sp011_permission_privacy.sql';
const checks=[];
async function as(c,who){await q(c,'SET LOCAL ROLE authenticated');await q(c,"SELECT set_config('request.jwt.claim.sub',$1,true)",[who||'']);}
async function anon(c){await q(c,'SET LOCAL ROLE anon');await q(c,"SELECT set_config('request.jwt.claim.sub','',true)");}
async function reject(c,fn,code){await q(c,'SAVEPOINT expected_denial');let e;try{await fn()}catch(err){e=err}finally{await q(c,'ROLLBACK TO SAVEPOINT expected_denial');await q(c,'RELEASE SAVEPOINT expected_denial')}assert.ok(e,'Expected rejection');if(code)assert.equal(e.code,code);}
async function test(c,name,fn){await q(c,'BEGIN');try{await fn();checks.push(name);console.log('PASS '+name)}finally{await q(c,'ROLLBACK')}}
async function setup(control){
  for(const role of ['postgres','anon','authenticated','service_role','authenticator']){
    const exists=(await q(control,'SELECT 1 FROM pg_roles WHERE rolname=$1',[role])).rowCount;
    if(!exists)await q(control,'CREATE ROLE '+role+(role==='postgres'?' SUPERUSER':role==='service_role'?' BYPASSRLS':role==='authenticator'?' NOINHERIT':'')+' NOLOGIN');
  }
  await q(control,'GRANT anon, authenticated, service_role TO authenticator WITH INHERIT FALSE, SET TRUE');
}
async function load(c){await q(c,build(catalog))}
async function seed(c){
  await q(c,"INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES ($1,'owner@example.invalid',now(),'{\"workspace_name\":\"Synthetic A\"}'),($2,'seller@example.invalid',now(),'{}'),($3,'other@example.invalid',now(),'{\"workspace_name\":\"Synthetic B\"}'),($4,'invite@example.invalid',now(),'{}'),($5,'unconfirmed@example.invalid',null,'{}'),($6,'manager@example.invalid',now(),'{}')",[OWNER,SELLER,OTHER,INVITEE,UNCONFIRMED,MANAGER]);
  const ids=(await q(c,'SELECT organization_id,user_id FROM memberships WHERE user_id IN ($1,$2)',[OWNER,OTHER])).rows;
  const A=ids.find(r=>r.user_id===OWNER).organization_id,B=ids.find(r=>r.user_id===OTHER).organization_id;
  await q(c,"INSERT INTO memberships(organization_id,user_id,role) VALUES ($1,$2,'consultant'),($1,$3,'admin')",[A,SELLER,MANAGER]);
  await q(c,"INSERT INTO leads(id,organization_id,business_name,phone,email,created_by) VALUES ($1,$2,'Synthetic customer','0001234567','a@example.invalid',$3),($4,$2,'Synthetic alias','+27001234567','A@example.invalid',$3),($5,$2,'Synthetic second','0009876543','b@example.invalid',$3)",[LEAD,A,OWNER,DUP,L2]);
  await q(c,`INSERT INTO products(id,organization_id,name,sku,unit_price,promo_price,promo_start,promo_end) VALUES ($1,$2,'Synthetic item','SP012A',2000,1500,${today},${today}+5),($3,$2,'Synthetic item 2','SP012B',2000,1500,${today},${today}+5)`,[ITEM,A,ITEM2]);
  return {A,B};
}
async function request(c,A,lead=LEAD,item=ITEM,channel='Call',confirmed=true){
 return (await q(c,`INSERT INTO pilot_requests(organization_id,lead_id,product_id,channel,source,reason,review_by,confirmed) VALUES($1,$2,$3,$4,'In store','Promotion',${today}+10,$5) RETURNING id`,[A,lead,item,channel,confirmed])).rows[0].id;
}
async function event(c,A,lead,kind){await q(c,'INSERT INTO pilot_events(organization_id,lead_id,kind) VALUES($1,$2,$3)',[A,lead,kind]);}
async function state(c,id){return (await q(c,'SELECT readiness FROM pilot_queue WHERE id=$1',[id])).rows[0]?.readiness}
async function role(c,A,user){return (await q(c,'SELECT role FROM memberships WHERE organization_id=$1 AND user_id=$2',[A,user])).rows[0]?.role}
(async()=>{const control=await connect('postgres');let c,r,created=false,restored=false;
try{
 await setup(control);await q(control,'CREATE DATABASE '+db);created=true;c=await connect(db);await load(c);
 console.log('Application catalog fixture loaded on PostgreSQL '+(await q(c,'SHOW server_version')).rows[0].server_version);
 // Catalog reconstruction is verified separately, before any candidate migration.
 const counts=(await q(c,`SELECT
 (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app_private') and c.relkind in ('r','v')) relations,
 (select count(*) from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app_private') and c.relkind='r' and a.attnum>0 and not a.attisdropped) columns,
 (select count(*) from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app_private')) constraints,
 (select count(*) from pg_indexes where schemaname in ('public','app_private')) indexes,
 (select count(*) from pg_policies where schemaname in ('public','app_private')) policies,
 (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','app_private') and p.prokind='f') functions`)).rows[0];
 for(const key of Object.keys(counts))assert.equal(Number(counts[key]),catalog[key].length,key);
 console.log('PASS application object counts '+JSON.stringify(counts));
 const local=(await q(c,read('tests/sp012/catalog-read.sql'))).rows[0];
 const norm=x=>Array.isArray(x)?x.map(norm):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,k==='acl'&&Array.isArray(v)?[...v].sort():norm(v)])):x;
 for(const key of ['relations','columns','constraints','indexes','policies','functions','triggers','views','grants','column_acl','constraint_flags']){
   const actual=norm(local[key]), expected=norm(catalog[key]);
   // Report only category and mismatch index, not live object definitions.
   const mismatches=expected.flatMap((obj,i)=>JSON.stringify(obj)===JSON.stringify(actual[i])?[]:[i]);
   assert.equal(actual.length,expected.length,key+' object count');
   assert.deepEqual(mismatches,[],key+' definition/ACL mismatch indexes');
   console.log('PASS '+key+' definition parity ('+expected.length+')');
 }
 const sortJson=a=>[...a].map(norm).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 for(const key of ['roles','role_membership']){assert.deepEqual(sortJson(local[key]),sortJson(catalog[key]),key);console.log('PASS '+key+' parity');}
 const schemaRights=rows=>rows.map(r=>({schema:r.schema,grants:r.acl.filter(x=>!x.startsWith('postgres=')&&!x.startsWith('pg_database_owner=')).map(x=>x.split('/')[0]).sort()})).sort((a,b)=>a.schema.localeCompare(b.schema));
 assert.deepEqual(schemaRights(local.schema_grants),schemaRights(catalog.schema_grants));
 console.log('PASS schema grants parity for public and gateway roles');
 const {A,B}=await seed(c);
 console.log('PASS real app signup trigger created synthetic owner workspaces and profiles');
 await test(c,'deployed role RPC already denies foreign user; candidate is not credited with that existing fix',async()=>{await as(c,OTHER);await reject(c,()=>q(c,'SELECT set_workspace_member_role($1,$2,$3)',[A,SELLER,'admin']));});
 await q(c,'BEGIN');await q(c,read(candidate));await q(c,'ROLLBACK');
 assert.equal((await q(c,"SELECT to_regclass('app_private.pilot_contact_suppression') AS t")).rows[0].t,null);
 console.log('PASS candidate DDL rollback on reconstructed catalog');
 await q(c,read(candidate));
 // Smoke committed separately only in the disposable database.
 await q(c,read('tests/retail.sql'));console.log('PASS inherited retail and ranking smoke on reconstructed catalog');
 await test(c,'anonymous and no-subject session denied CRM/contact requests and privileged RPC',async()=>{await anon(c);await reject(c,()=>q(c,'SELECT * FROM pilot_queue'),'42501');await reject(c,()=>q(c,'SELECT set_workspace_member_role($1,$2,$3)',[A,SELLER,'admin']),'42501');await as(c,null);assert.equal((await q(c,'SELECT * FROM leads')).rowCount,0);await reject(c,()=>request(c,A));});
 await test(c,'authorized owner role edits, consultant/admin denied owner-only changes',async()=>{await as(c,MANAGER);await reject(c,()=>q(c,'SELECT set_workspace_member_role($1,$2,$3)',[A,SELLER,'admin']));await as(c,OWNER);await q(c,'SELECT set_workspace_member_role($1,$2,$3)',[A,SELLER,'admin']);assert.equal(await role(c,A,SELLER),'admin');await reject(c,()=>q(c,'SELECT set_workspace_member_role($1,$2,$3)',[A,OWNER,'consultant']));});
 await test(c,'invitation requires matching confirmed identity; revoked token cannot be accepted',async()=>{await as(c,OWNER);const tok=(await q(c,"SELECT * FROM create_workspace_invitation($1,'invite@example.invalid','consultant')",[A])).rows[0].invite_token;const inv=(await q(c,'SELECT * FROM list_workspace_invitations($1)',[A])).rows[0].invitation_id;await as(c,UNCONFIRMED);await reject(c,()=>q(c,'SELECT * FROM accept_workspace_invitation($1)',[tok]));await as(c,OWNER);await q(c,'SELECT revoke_workspace_invitation($1,$2)',[A,inv]);await as(c,INVITEE);await reject(c,()=>q(c,'SELECT * FROM accept_workspace_invitation($1)',[tok]));assert.equal(await role(c,A,INVITEE),undefined);});
 await test(c,'confirmed invite accepted exactly once; permission role stays scoped',async()=>{await as(c,OWNER);const tok=(await q(c,"SELECT * FROM create_workspace_invitation($1,'invite@example.invalid','consultant')",[A])).rows[0].invite_token;await as(c,INVITEE);await q(c,'SELECT * FROM accept_workspace_invitation($1)',[tok]);assert.equal(await role(c,A,INVITEE),'consultant');await reject(c,()=>q(c,'SELECT * FROM accept_workspace_invitation($1)',[tok]));assert.equal((await q(c,'SELECT * FROM leads WHERE organization_id=$1',[B])).rowCount,0);});
 await test(c,'membership removed while same synthetic JWT subject persists: read/write/RPC revoked',async()=>{await as(c,SELLER);const req=await request(c,A);assert.equal(await state(c,req),'Ready');await q(c,'RESET ROLE');await q(c,'DELETE FROM memberships WHERE organization_id=$1 AND user_id=$2',[A,SELLER]);await as(c,SELLER);assert.equal(await state(c,req),undefined);assert.equal((await q(c,'SELECT * FROM leads')).rowCount,0);const x=await q(c,"UPDATE pilot_requests SET state='Reached' WHERE id=$1 RETURNING id",[req]);assert.equal(x.rowCount,0);await reject(c,()=>request(c,A,L2));await reject(c,()=>q(c,'SELECT set_workspace_member_role($1,$2,$3)',[A,OWNER,'admin']));});
 await test(c,'complaint requires fresh confirmation and closes old request',async()=>{await as(c,SELLER);const req=await request(c,A);await event(c,A,LEAD,'Complaint');assert.equal(await state(c,req),'Paused');await reject(c,()=>event(c,A,LEAD,'Resolved'));await as(c,OWNER);await event(c,A,LEAD,'Resolved');assert.equal(await state(c,req),'Reconfirm');await reject(c,()=>request(c,A,LEAD,ITEM,'Call',false));assert.equal(await state(c,await request(c,A)),'Ready');});
 await test(c,'privacy deletion review suppresses duplicate destinations, persists after lead deletion',async()=>{await as(c,SELLER);const req=await request(c,A,DUP);await event(c,A,LEAD,'Deletion review');assert.equal(await state(c,req),'Blocked');await reject(c,()=>request(c,A,DUP,ITEM2,'Email'));await as(c,OWNER);assert.equal((await q(c,'DELETE FROM leads WHERE id=$1 RETURNING id',[LEAD])).rowCount,1);await reject(c,()=>request(c,A,DUP,ITEM2,'Email'));await reject(c,()=>q(c,'SELECT * FROM app_private.pilot_contact_suppression'),'42501');});
 await test(c,'destination suppression is workspace-scoped; intentional synthetic workspace deletion removes only its suppression',async()=>{
   await as(c,SELLER);await event(c,A,LEAD,'Stop contact');
   await as(c,OTHER);
   const otherLead=(await q(c,"INSERT INTO leads(organization_id,business_name,phone,email,created_by) VALUES($1,'Synthetic matching destination','0001234567','a@example.invalid',$2) RETURNING id",[B,OTHER])).rows[0].id;
   const otherItem=(await q(c,`INSERT INTO products(organization_id,name,sku,unit_price,promo_price,promo_start,promo_end) VALUES($1,'Synthetic B product','SP012B-ONLY',2000,1500,${today},${today}+5) RETURNING id`,[B])).rows[0].id;
   const otherReq=await request(c,B,otherLead,otherItem);
   assert.equal(await state(c,otherReq),'Ready');
   await q(c,'RESET ROLE');assert.equal((await q(c,'SELECT COUNT(*) AS n FROM app_private.pilot_contact_suppression WHERE organization_id=$1',[A])).rows[0].n,'2');
   await q(c,'DELETE FROM organizations WHERE id=$1',[A]);
   assert.equal((await q(c,'SELECT COUNT(*) AS n FROM app_private.pilot_contact_suppression WHERE organization_id=$1',[A])).rows[0].n,'0');
   await as(c,OTHER);assert.equal(await state(c,otherReq),'Ready');
 });
 await test(c,'service role cannot call authenticated-only permission RPC or read private suppression table via normal grants',async()=>{await q(c,'SET LOCAL ROLE service_role');await reject(c,()=>q(c,'SELECT * FROM app_private.pilot_contact_suppression'),'42501');await reject(c,()=>q(c,'SELECT set_workspace_member_role($1,$2,$3)',[A,SELLER,'admin']),'42501');});
 await test(c,'rollback removes uncommitted suppression and reopens original eligibility',async()=>{await as(c,SELLER);const req=await request(c,A,DUP);await q(c,'SAVEPOINT stop');await event(c,A,LEAD,'Stop contact');assert.equal(await state(c,req),'Blocked');await q(c,'ROLLBACK TO SAVEPOINT stop');assert.equal(await state(c,req),'Ready');});
 console.log('Targeted transactional checks:',checks.length);
 // Two genuine database sessions: acceptance wins while revocation is waiting
 // for the invitation row. A successful revoke must never describe an accepted invite.
 await q(c,'BEGIN');await as(c,OWNER);
 const token=(await q(c,"SELECT * FROM create_workspace_invitation($1,'invite@example.invalid','consultant')",[A])).rows[0].invite_token;
 const invId=(await q(c,'SELECT * FROM list_workspace_invitations($1)',[A])).rows[0].invitation_id;
 await q(c,'COMMIT');
 const accepter=await connect(db);
 try {
   await q(accepter,'BEGIN');await as(accepter,INVITEE);
   await q(accepter,'SELECT * FROM accept_workspace_invitation($1)',[token]);
   await q(c,'BEGIN');await as(c,OWNER);
   const pid=(await q(c,'SELECT pg_backend_pid() AS pid')).rows[0].pid;
   const pending=q(c,'SELECT revoke_workspace_invitation($1,$2) AS revoked',[A,invId]).then(x=>({result:x.rows[0].revoked}),e=>({error:e}));
   let waiting=false;
   for(let i=0;i<80;i++){
     if((await q(control,"SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1",[pid])).rows[0]?.wait_event_type==='Lock'){waiting=true;break;}
     await new Promise(resolve=>setTimeout(resolve,10));
   }
   assert.ok(waiting,'Revocation did not wait on the pending accept');
   await q(accepter,'COMMIT');
   const outcome=await pending;
   assert.match(outcome.error?.message||'',/no longer active/i,'Accepted invite must not report revoked');
   await q(c,'ROLLBACK');
   const invite=(await q(c,'SELECT accepted_at,revoked_at FROM app_private.workspace_invitations WHERE id=$1',[invId])).rows[0];
   assert.ok(invite.accepted_at&&!invite.revoked_at);
   assert.equal((await q(c,'SELECT COUNT(*) AS n FROM memberships WHERE organization_id=$1 AND user_id=$2',[A,INVITEE])).rows[0].n,'1');
   console.log('PASS concurrent accept wins; existing revoke rejects instead of misleading success');
 }finally{await accepter.end();}

 // Create persistent synthetic recovery state, then export only this disposable database.
 await q(c,'BEGIN');await as(c,SELLER);
 const aliasRequest=await request(c,A,DUP);
 const complaintRequest=await request(c,A,L2);
 await event(c,A,LEAD,'Stop contact');
 await event(c,A,L2,'Privacy concern');
 await as(c,OWNER);await event(c,A,L2,'Resolved');
 assert.equal(await state(c,aliasRequest),'Blocked');assert.equal(await state(c,complaintRequest),'Reconfirm');
 await q(c,'RESET ROLE');await q(c,'DELETE FROM memberships WHERE organization_id=$1 AND user_id=$2',[A,SELLER]);await q(c,'COMMIT');
 const order=['auth.users','public.profiles','public.organizations','public.memberships','public.products','public.leads','public.lead_activities','public.follow_ups','public.quotes','public.quote_items','app_private.workspace_invitations','public.pilot_events','public.pilot_requests','public.pilot_goals','public.pilot_identity','app_private.pilot_contact_suppression'];
 const capture=async conn=>{const snapshot={};for(const table of order){snapshot[table]=(await q(conn,'SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'+ "'[]'"+'::jsonb) AS rows FROM '+table+' t')).rows[0].rows;}return snapshot;};
 const backup=await capture(c);
 const bytes=JSON.stringify(backup);
 const digest=crypto.createHash('sha256').update(bytes).digest('hex');
 // A logical, synthetic-only snapshot; no production backup or credentials are read.
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'sp012-synthetic-'));
 try {
   const file=path.join(tmp,'backup.json');fs.writeFileSync(file,bytes,{mode:0o600});
   const restoredBytes=fs.readFileSync(file,'utf8');assert.equal(crypto.createHash('sha256').update(restoredBytes).digest('hex'),digest);
   await q(control,'CREATE DATABASE '+restore);restored=true;r=await connect(restore);await load(r);await q(r,read(candidate));
   const data=JSON.parse(restoredBytes);
   await q(r,'BEGIN');
   // Restore original timestamps and history; leave FK/check/unique constraints enabled.
   // Trigger disabling is confined to this throwaway import transaction.
   for(const table of order)await q(r,'ALTER TABLE '+table+' DISABLE TRIGGER USER');
   for(const table of order)await q(r,'INSERT INTO '+table+' SELECT * FROM jsonb_populate_recordset(NULL::'+table+',$1::jsonb)',[JSON.stringify(data[table])]);
   for(const table of order)await q(r,'ALTER TABLE '+table+' ENABLE TRIGGER USER');
   await q(r,'COMMIT');
   assert.deepEqual(await capture(r),backup);
   const originalPost=(await q(c,read('tests/sp012/catalog-read.sql'))).rows[0], restoredPost=(await q(r,read('tests/sp012/catalog-read.sql'))).rows[0];
   for(const key of ['relations','columns','constraints','indexes','policies','functions','triggers','views','grants','column_acl','constraint_flags']) assert.deepEqual(norm(restoredPost[key]),norm(originalPost[key]),'Restored '+key);
   console.log('PASS synthetic logical backup checksum and exact data + catalog restored ('+order.length+' tables)');
   await test(r,'restored permission states, suppression, revocation and fresh confirmed recovery',async()=>{
     await as(r,SELLER);assert.equal(await state(r,aliasRequest),undefined);
     await as(r,OWNER);assert.equal(await state(r,aliasRequest),'Blocked');assert.equal(await state(r,complaintRequest),'Reconfirm');
     await reject(r,()=>request(r,A,DUP,ITEM2,'Email'));
     assert.equal(await state(r,await request(r,A,L2)),'Ready');
   });
 } finally {fs.rmSync(tmp,{recursive:true,force:true});}
}finally{if(r)await r.end();if(c)await c.end();if(restored)await q(control,'DROP DATABASE '+restore+' WITH (FORCE)');if(created)await q(control,'DROP DATABASE '+db+' WITH (FORCE)');await control.end();}
})().catch(e=>{console.error(e);process.exitCode=1});
