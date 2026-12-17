process.chdir(require('node:path').join(__dirname,'../public/preview'))
const vm=require('vm'),fs=require('fs'),assert=require('assert').strict
const nodes={},events={},formStub={elements:{person:{value:0},channel:{value:0},trigger:{value:0},budget:{}}}
const modal={close(){this.open=false},showModal(){this.open=true},querySelector:s=>s==='form'?formStub:{}}
const doc={querySelector:s=>s==='dialog'?modal:nodes[s]??={scrollIntoView(){}},addEventListener:(k,h)=>events[k]=h}
let tests=0
const env=vm.createContext({assert,console,document:doc,window:{scrollTo(){}},location:{get hash(){return this.h||''},set hash(v){this.h='#'+v.replace(/^#/,'')}},FormData:class{constructor(el){return Object.entries(el.d)}},events,setTimeout(){},clearTimeout(){},ok(a,b){assert.deepEqual(a,b);tests++}})
for(const f of ['icons','app','workflow'])vm.runInContext(fs.readFileSync(f+'.js','utf8'),env,{filename:f+'.js'})
vm.runInContext(`
const show=r=>{location.hash=r;render();ok($('#app').innerHTML.includes('undefined'),false)}
const save=(form,d)=>{events.submit({preventDefault(){},target:{dataset:{form},d}});render()}
ok($('#app').innerHTML.includes('Petronella'),true)
openAction('demo');render()
for(const route in pages)show(route==='customer'?'customer:48':route)
show('home')
for(let key of ['onboard','terms','rights','settings','quick','add','edit:48','wish:48','product:0','product','promo:0','detail:0','seller:2','plans','levels','lesson:1','newtask','record','problem:48','task:0','publicview','offer','target','reset','tip']){
 openAction(key);ok(modal.open,true);ok(modal.innerHTML.includes('undefined'),false);modal.close()
}
const current=()=>requestStatus(wishes.find(x=>x.person===48&&x.product===0))
const promo={price:1500,from:dateKey(),until:dateKey(4)}
ok(current(),'Waiting');save('product:0',{price:1900,stock:'on'});ok(current(),'Waiting')
save('promo:5',promo);ok(current(),'Waiting')
save('promo:0',promo);save('promo:0',promo);ok(current(),'Ready');ok(wishes.length,1)
openAction('detail:0');ok(modal.innerHTML.includes('R500'),true)
save('product:0',{price:1900});ok(current(),'Sold out')
save('product:0',{price:1900,stock:'on'});ok(current(),'Ready')
products[0].offer.until=dateKey(-1);ok(current(),'Waiting')
save('promo:0',promo);ok(current(),'Ready')
const data={person:48,product:1,channel:0,trigger:2,source:0,budget:900,review:dateKey(20)}
save('wish',data);save('approve',{confirmed:'on'});ok(wishes.length,2);ok(bucket(wishes[0]),0)
save('record',{person:48,type:'1',product:1,note:'sale'});ok(wishes[0].end,'Purchased');ok(current(),'Ready')
save('record',{person:48,type:'3',product:1,note:'confidential'});ok(current(),'Issue open')
show('home');ok($('#app').innerHTML.includes('confidential'),false)
openAction('resolve:0');ok(current(),'Review required');openAction('release:1');ok(current(),'Ready')
save('retry:1',{date:dateKey(1)});ok(bucket(wishes[1]),1)
openAction('stop:1');ok(current(),'Withdrawn');ok(wishes[1].retry,null)
save('wish',{...data,product:3,trigger:1});save('approve',{confirmed:true})
save('product:3',{price:300,stock:'on'});ok(requestStatus(wishes[0]),'Ready')
save('edit:48',{name:'Petronella',phone:'0000000001',email:'',product:1});ok(requestStatus(wishes[0]),'Reconfirm contact')
save('wish',{...data,person:0});ok(draft,null)
save('add',{name:'Copy',phone:'0000000001',email:'',product:1});ok(people.length,49)
save('wish',{...data,product:2,trigger:3});save('approve',{confirmed:true})
save('product:2',{price:1200});save('product:2',{price:1200,stock:'on'});ok(requestStatus(wishes[0]),'Ready')
openAction('reached:0');ok(wishes[0].end,'Completed')
save('rights',{person:48,kind:2});ok(people[48].block,true);ok(wishes[1].end,'Withdrawn')
save('settings',{mode:1,user:'Demo'});ok(people.length,2);ok(customerList('Petronella').includes('Petronella'),false);ok(tasks.length,0)
save('settings',{mode:2,user:'Demo'});show('customer:1');ok($('#app').innerHTML.includes('Daniels'),false)
save('settings',{mode:0,user:'Demo'});ok(people.length,49);ok(cases.length,1)
save('privacy',{});ok(ranking().includes('Demo'),false);ok(talent().includes('Demo'),false)
openAction('decline');ok(offerStatus,'Declined');openAction('complete:0');ok(done.has(0),true)
`,env)
console.log(tests,'checks passed')
