process.chdir(process.env.SALESPILOT_REVIEW_DIR || "/tmp/sp-01/preview")
const vm=require('vm'),fs=require('fs'),assert=require('assert').strict
function createEnv(){
const nodes={},events={},formStub={elements:{person:{value:0},channel:{value:0},trigger:{value:0},budget:{}}}
const modal={close(){this.open=false},showModal(){this.open=true},querySelector:s=>s==='form'?formStub:{}}
const doc={querySelector:s=>s==='dialog'?modal:nodes[s]??={scrollIntoView(){}},addEventListener:(k,h)=>events[k]=h}
let tests=0
const env=vm.createContext({assert,console,document:doc,window:{scrollTo(){}},location:{get hash(){return this.h||''},set hash(v){this.h='#'+v.replace(/^#/,'')}},FormData:class{constructor(el){return Object.entries(el.d)}},events,setTimeout(){},clearTimeout(){},ok(a,b){assert.deepEqual(a,b);tests++}})
for(const f of ['icons','app','workflow'])vm.runInContext(fs.readFileSync(f+'.js','utf8'),env,{filename:f+'.js'})
vm.runInContext("const save=(form,d)=>{events.submit({preventDefault(){},target:{dataset:{form},d}});render()}; entered=true",env);
return env;
}
const checks=[
 ["promotion request history records original permission, retry and withdrawal", `
  save('promo:0',{price:1800,from:dateKey(),until:dateKey(4),stock:'on'});
  const w=wishes[0];
  ok(w.history.some(v=>v.includes('Permission confirmed')),true);
  save('retry:0',{date:dateKey(1)});
  ok(w.history.some(v=>v.includes('Retry scheduled')),true);
  openAction('stop:0');
  ok(w.history.some(v=>v.includes('Withdrawn')),true);
 `],
 ["contact changes and record-wide withdrawal have separate history", `
  const w=wishes[0];
  save('edit:48',{name:'Fictional customer',phone:'0000000001',email:'',product:1});
  ok(w.history.some(v=>v.includes('Contact changed')),true);
  openAction('haltYes:48');
  ok(w.history.some(v=>v.includes('customer record')),true);
 `],
 ["sales status filters use actual session entries and dispute is not counted as active", `
  purchase(48,0);
  ok(activeSampleSales(),1);
  ok(salesCard().includes('1 of 1'),true);
  save('sale:0',{status:'3'});
  ok(activeSampleSales(),0);
  openAction('sampleSaleFilter:1');
  ok(salesCard().includes('0 of 1'),true);
  openAction('sampleSaleFilter:4');
  ok(salesCard().includes('1 of 1'),true);
 `],
 ["no sample ranking is presented as verified activity", `
  ok(ranking().includes('Sample leaderboard'),true);
  openAction('levels');
  ok(modal.innerHTML.includes('Illustrative progress'),true);
 `]
];

for(const [name,code] of checks){
 try{vm.runInContext("{"+code+"}",createEnv());console.log(name+": PASS")}
 catch(e){console.log(name+": FAIL - "+e.message);process.exitCode=1}
}
