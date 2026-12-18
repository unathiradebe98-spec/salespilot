// Real Chromium + the actual built Next application and Supabase JS/SSR client.
// The local HTTP fixture is NOT GoTrue or PostgREST. Never configure live keys.
const assert=require('node:assert/strict'),http=require('node:http'),crypto=require('node:crypto'),path=require('node:path'),fs=require('node:fs'),{spawn}=require('node:child_process');
const {chromium}=require('playwright-core'),localChromium=require('@sparticuz/chromium');
if(process.env.SP013_DISPOSABLE!=='1')throw Error('Explicit disposable-only confirmation required');
const base='http://localhost:57332',api='http://127.0.0.1:57331',key='synthetic-local-only-key',mode=process.argv[2]||'candidate';
const root=path.resolve(__dirname,'../..');
if(!['baseline','candidate'].includes(mode))throw Error('Use baseline or candidate');
const userId='c0130000-0000-4000-8000-000000000001',org='c0130000-0000-4000-8000-000000000002',email='qa-owner@example.invalid',password='Synthetic-QA-Only-13';
const today=(n=0)=>new Date(Date.now()+7200000+n*86400000).toISOString().slice(0,10);
const user={id:userId,aud:'authenticated',role:'authenticated',email,created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z',email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{provider:'email',providers:['email']},user_metadata:{full_name:'Synthetic Owner'},identities:[]};
const lead={id:'c0130000-0000-4000-8000-000000000003',business_name:'Synthetic browser customer',phone:'0001234567',email:'contact@example.invalid'};
const product={id:'c0130000-0000-4000-8000-000000000004',name:'Synthetic item',sku:'QA-013',unit_price:2000,promo_price:1500,promo_start:today(-1),promo_end:today(4),in_stock:true};
const request={id:'c0130000-0000-4000-8000-000000000005',lead_id:lead.id,product_id:product.id,organization_id:org,price:1500,channel:'Call',reason:'Promotion',review_by:today(10),state:'Open',readiness:'Ready',budget:null};
const state={session:null,member:true,logoutFail:false,apiCalls:0,writes:0,authCalls:0};
const secret=crypto.randomBytes(32);
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function issue(){const exp=Math.floor(Date.now()/1000)+3600,session=crypto.randomUUID();const h=b64({alg:'HS256',typ:'JWT'}),p=b64({sub:userId,role:'authenticated',aud:'authenticated',email,exp,iat:exp-3600,session_id:session,aal:'aal1',iss:api+'/auth/v1'});const jwt=h+'.'+p+'.'+crypto.createHmac('sha256',secret).update(h+'.'+p).digest('base64url');const token={access_token:jwt,refresh_token:crypto.randomUUID(),token_type:'bearer',expires_in:3600,expires_at:exp,user};state.session=token;return token;}
const allowed=req=>!!state.session&&req.headers.authorization==='Bearer '+state.session.access_token;
const cors={'access-control-allow-origin':base,'access-control-allow-methods':'GET,POST,PATCH,PUT,DELETE,OPTIONS,HEAD','access-control-allow-headers':'authorization,apikey,accept,content-type,x-client-info,x-supabase-api-version,prefer,range,range-unit,accept-profile,content-profile','access-control-expose-headers':'content-range'};
function json(res,body,status=200,headers={}){res.writeHead(status,{...cors,'content-type':'application/json',...headers});res.end(body===null?'':JSON.stringify(body));}
async function body(req){let x='';for await(const c of req)x+=c;return x?JSON.parse(x):{}}
const fixture=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,api),p=u.pathname,m=req.method;state.apiCalls++;
 if(m==='OPTIONS')return json(res,null,204);
 if(p.startsWith('/auth/v1/')){
   state.authCalls++;
   if(p==='/auth/v1/token'&&m==='POST'){
     const b=await body(req);
     if(u.searchParams.get('grant_type')==='password'){
       if(b.email!==email||b.password!==password)return json(res,{code:'invalid_credentials',message:'Invalid login credentials'},400);
       return json(res,issue());
     }
     if(u.searchParams.get('grant_type')==='refresh_token'&&state.session&&b.refresh_token===state.session.refresh_token)return json(res,issue());
     return json(res,{code:'refresh_token_not_found',message:'Session no longer available'},400);
   }
   if(p==='/auth/v1/user'&&m==='GET')return allowed(req)?json(res,user):json(res,{code:'session_not_found',message:'Session unavailable'},401);
   if(p==='/auth/v1/logout'&&m==='POST'){
     if(!allowed(req))return json(res,{code:'session_not_found',message:'Session unavailable'},401);
     if(state.logoutFail)return json(res,{code:'unexpected_failure',message:'Synthetic logout failure'},500);
     state.session=null;return json(res,null,204);
   }
   // No recovery or signup emails leave this fixture. Unsupported endpoints fail.
   return json(res,{code:'not_implemented',message:'Fixture deliberately does not send mail or emulate this Auth endpoint'},400);
 }
 if(!p.startsWith('/rest/v1/'))return json(res,{message:'Unknown fixture endpoint'},404);
 if(!allowed(req))return json(res,{code:'PGRST301',message:'Synthetic session denied',details:null,hint:null},401);
 const table=p.split('/').pop(),single=(req.headers.accept||'').includes('vnd.pgrst.object');
 const answer=rows=>json(res,single?(rows[0]||null):rows);
 if(m==='HEAD')return json(res,null,200,{'content-range':'*/0'});
 if(m==='PATCH'&&table==='pilot_requests'){state.writes++;return answer([{id:request.id}]);}
 if(m!=='GET')return json(res,{code:'42501',message:'Unsupported local fixture write',details:null,hint:null},403);
 if(table==='memberships')return answer(state.member?[{organization_id:org,user_id:userId,role:'owner',organizations:{name:'Synthetic browser workspace',id:org}}]:[]);
 if(!state.member)return answer([]);
 if(table==='pilot_queue'&&u.searchParams.get('readiness')==='eq.Ready')return answer([{channel:request.channel,lead_id:lead.id,price:request.price}]);
 if(table==='pilot_queue'&&u.searchParams.get('state')==='neq.Open')return answer([]);
 const data={leads:[lead],products:[product],pilot_queue:[request],follow_ups:[],pilot_events:[],pilot_goals:[],pilot_identity:[],pilot_board:[]};
 if(!(table in data))return json(res,{code:'PGRST205',message:'Unsupported fixture route',details:null,hint:null},404);
 return answer(data[table]);
 }catch(e){json(res,{code:'fixture_error',message:String(e.message)},500)}});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 let app,browser,context,errors=[],failures=0,results=[],logs='',blocked=[];
 const artifact=process.env.SP013_EVIDENCE_DIR;
 try {
  await new Promise((resolve,reject)=>fixture.once('error',reject).listen(57331,'127.0.0.1',resolve));
  assert.equal(fixture.address().address,'127.0.0.1');
  for(const f of ['.env','.env.local','.env.production','.env.production.local'])assert.ok(!fs.existsSync(path.join(root,f)),'Unexpected runtime env file');
  app=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'start','-H','127.0.0.1','-p','57332'],{cwd:root,env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:api,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:key,NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']});
  app.stdout.on('data',d=>logs+=d);app.stderr.on('data',d=>logs+=d);
  let ready=false;
  for(let i=0;i<80;i++){try{const r=await fetch(base+'/preview/index.html');if(r.ok){ready=true;break}}catch{}await wait(250)}
  assert.ok(ready,'Next application did not listen: '+logs.slice(-500));
  browser=await chromium.launch({executablePath:await localChromium.executablePath(),args:localChromium.args,headless:true,timeout:15000});
  console.log('Actual Chromium',browser.version());
  context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===base||u.origin===api||u.protocol==='data:')return route.continue();blocked.push(u.origin);return route.abort();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7000);
  const step=async(name,red,fn)=>{try{await fn();if(mode==='baseline'&&red){console.log('UNEXPECTED GREEN '+name);failures++}else{console.log('PASS '+name);results.push(name)}}catch(e){if(mode==='baseline'&&red&&e.code==='ERR_ASSERTION'){console.log('EXPECTED RED '+name+' — '+e.message.split('\n')[0]);}else{console.error('FAIL '+name+' — '+e.message);failures++;}}};
  const save=async name=>{if(artifact){fs.mkdirSync(artifact,{recursive:true});await page.screenshot({path:path.join(artifact,name+'.png'),fullPage:true})}};
  const signedIn=()=>page.getByRole('heading',{name:'Today',exact:true});
  const signIn=async()=>{
    await page.goto(base+'/');await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await signedIn().waitFor();await page.getByText('Synthetic browser customer',{exact:true}).first().waitFor();
  };
  const bodyText=()=>page.locator('body').innerText();
  const noOverflow=async w=>{const m=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(m.scroll<=w+1,'Horizontal page overflow '+JSON.stringify(m));return m;};
  for(const w of [320,390,1440])await step('original preview renders/operates at '+w+'px without API use',false,async()=>{
    await page.setViewportSize({width:w,height:w===1440?900:844});
    const before=state.apiCalls;
    await page.goto(base+'/preview/index.html?rehearsal='+w+'#home');
    await page.getByText('Try Petronella’s request',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Privacy & preview terms'}).click();
    await page.locator('dialog[open]').getByText(/never sends messages/i).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('[data-a="demo"]').click();
    await page.getByText('Preview · Fictional data · Resets on reload',{exact:true}).waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await noOverflow(w);
    assert.equal(state.apiCalls,before,'Fictional preview contacted service');
    await save('preview-'+w);
  });
  await page.setViewportSize({width:320,height:844});
  await step('unauthenticated protected route redirects to accessible sign-in',false,async()=>{
    await page.goto(base+'/dashboard/pilot');await page.getByRole('heading',{name:'Sign in to SalesPilot'}).waitFor();assert.equal(new URL(page.url()).pathname,'/');
    await noOverflow(320);assert.ok(await page.getByRole('button',{name:'Sign in',exact:true}).isEnabled());
    await save('signin-320');
  });
  await step('malformed invite remains on a safe explanatory page',false,async()=>{
    await page.goto(base+'/invite/accept?token=bad');await page.getByRole('heading',{name:'Invitation link not valid'}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Return to SalesPilot'}).count(),1);
  });
  await step('failed callback shows a helpful error rather than an unexplained login reset',true,async()=>{
    await page.goto(base+'/auth/callback?next=https%3A%2F%2Fexample.invalid');
    await page.getByRole('heading',{name:'Sign in to SalesPilot'}).waitFor();
    assert.equal(new URL(page.url()).origin,base);
    await wait(200);
    assert.match(await bodyText(),/link (?:is invalid|may have expired|has expired)|invalid or expired link/i,'Missing clear failed-link feedback');
  });
  await step('invalid password response is shown, then local synthetic sign-in opens pilot',false,async()=>{
    await page.goto(base+'/');await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill('wrong-synthetic');
    await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('alert').filter({hasText:/invalid login credentials/i}).waitFor();
    await page.locator('#auth-password').fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await signedIn().waitFor();await page.getByText('Synthetic browser customer',{exact:true}).first().waitFor();
    await noOverflow(320);await save('pilot-320');
    await page.setViewportSize({width:390,height:844});await noOverflow(390);await save('pilot-390');
  });
  await step('real-browser contact review and membership revocation remove stale details',false,async()=>{
    await page.getByRole('button',{name:'Review call'}).click();await page.getByText('Call · '+lead.phone,{exact:true}).waitFor();
    state.member=false;await page.getByRole('button',{name:'Refresh'}).click();
    await page.getByRole('status').filter({hasText:/workspace access changed/i}).waitFor();
    assert.ok(!(await bodyText()).includes(lead.phone));assert.equal(await page.getByRole('button',{name:'Review call'}).count(),0);
    state.member=true;await page.getByRole('button',{name:'Refresh'}).click();
    await page.getByRole('button',{name:'Review call'}).waitFor();assert.equal(state.writes,0);
  });
  await step('failed sign-out is explicit, stays available for safe retry',true,async()=>{
    state.logoutFail=true;
    await page.getByRole('button',{name:'Sign out',exact:true}).click();
    // Allow the original implementation's redirected page (if any) to settle.
    await wait(450);
    assert.match(await bodyText(),/could not sign out|unable to sign out|sign.out could not be confirmed/i,'Logout failure not communicated');
    assert.equal(new URL(page.url()).pathname,'/dashboard/pilot');
    assert.ok(await page.getByRole('button',{name:'Sign out',exact:true}).isEnabled());
    assert.ok(state.session,'Fixture session must still exist after refused logout');
  });
  await step('successful sign-out clears browser session and blocks protected route',false,async()=>{
    state.logoutFail=false;
    // Keep the positive sign-out check independent of an expected baseline failure.
    if(!await page.getByRole('button',{name:'Sign out',exact:true}).count()){
      state.session=null;await context.clearCookies();await signIn();
    }
    await page.getByRole('button',{name:'Sign out',exact:true}).waitFor();
    await page.getByRole('button',{name:'Sign out',exact:true}).click();
    await page.getByRole('heading',{name:'Sign in to SalesPilot'}).waitFor();
    assert.equal(state.session,null);await page.goto(base+'/dashboard/pilot');await page.getByRole('heading',{name:'Sign in to SalesPilot'}).waitFor();
  });
  await step('synthetic server session rejection redirects subsequent protected load',false,async()=>{
    await signIn();state.session=null;await page.reload();
    await page.getByRole('heading',{name:'Sign in to SalesPilot'}).waitFor();
    assert.equal(new URL(page.url()).pathname,'/');assert.ok(!(await bodyText()).includes(lead.business_name));
  });
  console.log('External requests blocked:',[...new Set(blocked)].join(', ')||'none');
  assert.deepEqual(errors,[],'Uncaught browser errors');
  assert.deepEqual(blocked,[],'Unexpected external browser requests (blocked)');
  assert.equal(state.writes,0,'No fixture business writes expected');
  assert.equal(results.length,mode==='baseline'?9:11,'Unexpected passage count');
  console.log('Browser cases passed:',results.length,'unexpected failures:',failures,'fixture writes:',state.writes);
  if(failures)process.exitCode=1;
 }finally{
  if(context)await context.close();if(browser)await browser.close();if(app){app.kill('SIGTERM');await new Promise(r=>{app.once('exit',r);setTimeout(r,1500).unref()})}await new Promise(r=>fixture.close(r));
 }
}
main().catch(e=>{console.error(e.stack);process.exitCode=1});
