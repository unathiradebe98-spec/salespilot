// Actual Pilot React component + real Supabase JS query client; a scripted fetch
// boundary and JSDOM only. No hosted Auth, data, real browser or network.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {JSDOM}=require('jsdom'),React=require('react'),{createRoot}=require('react-dom/client'),{act}=React;
const {build}=require('esbuild'),{createClient}=require('@supabase/supabase-js');
const rootDir=path.resolve(__dirname,'../..'), mode=process.argv[2]||'candidate';
const org='c0120000-0000-4000-8000-000000000100',user='c0120000-0000-4000-8000-000000000101';
const now=new Date(),date=(n=0)=>new Date(now.getTime()+n*86400000+7200000).toISOString().slice(0,10);
const phone='0001234567', person='Synthetic buyer A';
const lead={id:'lead-a',business_name:person,phone,email:'a@example.invalid'};
const product={id:'product-a',name:'Synthetic product',sku:'QA1',unit_price:2000,promo_start:date(-1),promo_end:date(3),promo_price:1500,in_stock:true};
const row={id:'request-a',lead_id:lead.id,product_id:product.id,price:1500,channel:'Call',reason:'Promotion',review_by:date(10),readiness:'Ready',state:'Open',budget:null};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function response(body,status=200,headers={}){return new Response(body===null?null:JSON.stringify(body),{status,headers:{'Content-Type':'application/json',...headers}})}
function fake(s){
 return createClient('http://127.0.0.1:1','synthetic-key',{
   auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'sp012-test'},
   global:{fetch:async(input,init={})=>{
     const url=new URL(typeof input==='string'?input:input.url),table=url.pathname.split('/').pop(),method=init.method||'GET';
     assert.equal(url.host,'127.0.0.1:1','NO external request allowed');
     const single=new Headers(init.headers).get('Accept')?.includes('vnd.pgrst.object');
     const result=rows=>response(single?rows[0]||null:rows);
     if(method==='POST'){
       assert.equal(table,'leads');s.writes++;
       const payload=JSON.parse(init.body);assert.equal(payload.business_name,'Unsaved synthetic customer');
       return response({code:'23514',message:'Check violation',details:null,hint:null},400);
     }
     if(method==='PATCH'){
       assert.equal(table,'pilot_requests');assert.equal(url.searchParams.get('organization_id'),'eq.'+org);
       assert.equal(url.searchParams.get('id'),'eq.'+row.id);
       s.writes++;
       if(s.writeError)return response({code:'40001',message:'Permission changed',details:null,hint:null},409);
       if(s.failReadAfterWrite)s.readFail=true;
       return result([{id:row.id}]);
     }
     if(table==='pilot_queue'&&url.searchParams.get('readiness')==='eq.Ready'){
       assert.equal(url.searchParams.get('organization_id'),'eq.'+org);
       assert.equal(url.searchParams.get('id'),'eq.'+row.id);
       if(s.reviewError)return response({code:'42501',message:'Permission denied',details:null,hint:null},403);
       if(s.deferReview){await new Promise(resolve=>{s.resolveReview=resolve;});}
       return result([{channel:row.channel,lead_id:row.lead_id,price:row.price}]);
     }
     if(s.readFail&&table==='leads')return response({code:'PGRST000',message:'Unavailable',details:null,hint:null},503);
     if(table==='memberships')return result(s.revoked?[]:[{organization_id:org,user_id:user,role:'owner'}]);
     if(method==='HEAD')return response(null,200,{'Content-Range':'0-0/0'});
     if(s.revoked)return result([]);
     const fixtures={leads:[lead],products:[product],pilot_queue:[row],follow_ups:[],pilot_events:[],pilot_goals:[],pilot_identity:[],pilot_board:[]};
     assert.ok(table in fixtures,'Unexpected table '+table);
     return result(fixtures[table]);
   }}});
}
async function main(){
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'http://127.0.0.1:2/dashboard/pilot',pretendToBeVisual:true});
 const w=dom.window;
 for(const [k,v] of Object.entries({window:w,document:w.document,navigator:w.navigator,location:w.location,HTMLElement:w.HTMLElement,Event:w.Event,FormData:w.FormData,IS_REACT_ACT_ENVIRONMENT:true})){Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});}
 w.scrollTo=()=>{};
 const file=path.join(rootDir,'tests/sp012/.pilot-ui-bundle.cjs');
 await build({entryPoints:[process.env.SP012_PILOT_ENTRY||path.join(rootDir,'app/dashboard/pilot/pilot.tsx')],outfile:file,bundle:true,platform:'node',format:'cjs',jsx:'automatic',loader:{'.css':'empty'},external:['react','react-dom','react/jsx-runtime'],plugins:[{name:'local-fetch-only',setup(b){b.onResolve({filter:/^@\/lib\/supabase\/client$/},()=>({path:'client',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const createClient = () => globalThis.__sp012Client;',loader:'js'}));}}]});
 const Pilot=require(file).default;
 let currentScenario;
 const scenarioProxy=new Proxy({}, {get:(_,key)=>currentScenario[key],set:(_,key,value)=>{currentScenario[key]=value;return true;}});
 globalThis.__sp012Client=fake(scenarioProxy);
 const mount=async s=>{currentScenario=s;const r=createRoot(w.document.querySelector('#root'));await act(async()=>{r.render(React.createElement(Pilot,{user,space:{id:org,name:'Synthetic workspace',role:'owner'},spaces:[{id:org,name:'Synthetic workspace',role:'owner'}]}));await flush()});return r;};
 const click=async label=>{let b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===label||b.getAttribute('aria-label')===label);assert.ok(b,'Missing button: '+label);await act(async()=>{b.click();await flush()});};
 const button=label=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()===label);
 const body=()=>document.body.textContent;
 const status=()=>document.querySelector('[role=status]').textContent;
 const scenarios=[
 ['refresh failure removes stale customer and contact actions, explicit refresh recovers',true,async s=>{
   assert.ok(button('Review call'));s.readFail=true;await click('Refresh');
   assert.match(status(),/could not load workspace/i);
   assert.ok(!button('Review call')&&!body().includes(person),'Stale customer and review remain visible after failed refresh');
   await click('Customers');assert.match(status(),/could not load workspace/i);
   s.readFail=false;await click('Refresh');assert.ok(body().includes(person),'Refresh did not recover current customer');
   await click('Today');assert.ok(button('Review call'));await click('Review call');assert.ok(body().includes(phone));
 }],
 ['old review response cannot re-reveal a contact after explicit refresh',true,async s=>{
   s.deferReview=true;await click('Review call');assert.equal(typeof s.resolveReview,'function');
   await click('Refresh');await act(async()=>{s.resolveReview();await flush()});
   assert.ok(!body().includes(phone)&&!button('Mark reached'),'Late review revealed contact after refresh');
 }],
 ['membership removal is an access error, not an apparently empty active workspace',true,async s=>{
   s.revoked=true;await click('Refresh');
   assert.match(status(),/workspace access changed/i);assert.ok(!button('New request'));
 }],
 ['contention denial clears stale actions and requires explicit refresh',true,async s=>{
   await click('Review call');assert.ok(body().includes(phone));s.writeError=true;await click('Mark reached');
   assert.match(status(),/refresh/i);assert.equal(s.writes,1);
   assert.ok(!button('Review call')&&!button('Mark reached'),'Denied write left stale review actionable');
   s.writeError=false;await click('Refresh');assert.ok(button('Review call'));assert.equal(s.writes,1,'Automatic write replay');
 }],
 ['confirmed save followed by read failure preserves acknowledgement but clears stale actions',true,async s=>{
   await click('Review call');s.failReadAfterWrite=true;await click('Mark reached');
   assert.match(status(),/saved.*refresh/i);assert.equal(s.writes,1);
   assert.ok(!button('Review call')&&!button('Mark reached'),'Saved request remained actionable after failed refresh');
 }],
 ['definite input validation rejection preserves the unsaved form for correction',false,async s=>{
   await click('＋ Customer');
   const form=document.querySelector('form'),name=form.querySelector('[name=name]'),number=form.querySelector('[name=phone]');
   name.value='Unsaved synthetic customer';number.value='0004343434';
   await act(async()=>{form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await flush()});
   assert.equal(s.writes,1);assert.ok(document.querySelector('form'),'Definite validation error discarded unsaved form');
   assert.equal(document.querySelector('[name=name]').value,'Unsaved synthetic customer');
   assert.match(status(),/check|save/i);
 }],
 ['denied review does not expose contact and explicit refresh can recover',false,async s=>{
   s.reviewError=true;await click('Review call');assert.ok(!body().includes(phone)&&!button('Mark reached'));assert.match(status(),/refresh/i);
   s.reviewError=false;await click('Refresh');await click('Review call');assert.ok(body().includes(phone));
 }]
 ];
 let failures=0;
 try{
  for(const [name,red,fn] of scenarios){const s={writes:0};const r=await mount(s);
   try{await fn(s);if(mode==='baseline'&&red){console.log('UNEXPECTED GREEN '+name);failures++;}else console.log('PASS '+name);}
   catch(e){if(mode==='baseline'&&red&&e.code==='ERR_ASSERTION')console.log('EXPECTED RED '+name+' — '+e.message.split('\n')[0]);else{console.error('FAIL '+name+' — '+e.stack);failures++;}}
   finally{await act(async()=>{r.unmount();await flush()});}
  }
 }finally{dom.window.close();fs.rmSync(file,{force:true})}
 console.log('UI cases:',scenarios.length,'unexpected failures:',failures);if(failures)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
