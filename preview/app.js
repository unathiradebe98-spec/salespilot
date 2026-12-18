// Standalone UI preview. All changes live in this tab's memory only.
const $=s=>document.querySelector(s), modal=$('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const icon=(k,n=22,color='currentColor',fill='none')=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" stroke="${color}" fill="${fill}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`
const logo=`<div class="brand"><svg width="36" height="36" viewBox="0 0 36 36" fill="#35ebcc"><rect x="2" y="23" width="7" height="12" rx="2"/><rect x="13" y="17" width="7" height="18" rx="2"/><rect x="24" y="11" width="7" height="24" rx="2"/><path d="M3 18L12 9L18 12L30 2M23 2H30V8" fill="none" stroke="#35ebcc" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Sales<i>Pilot</i></span></div>`
const cup=`<svg width="94" height="92" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="g"><stop stop-color="#f08c00"/><stop offset=".35" stop-color="#fff17e"/><stop offset=".72" stop-color="#ffc219"/><stop offset="1" stop-color="#ef8000"/></linearGradient></defs><path d="M29 20H10Q10 52 40 51M71 20H90Q90 52 60 51" fill="none" stroke="#ffca24" stroke-width="6"/><path fill="url(#g)" d="M22 10H78Q76 56 55 60Q54 75 68 78V83H32V78Q46 75 45 60Q24 56 22 10"/><rect x="25" y="82" width="50" height="10" rx="3" fill="#211749"/><rect x="35" y="84" width="30" height="6" rx="1" fill="url(#g)"/><path fill="#fff7b7" d="M50 19L55 29L66 30L58 38L60 49L50 43L40 49L42 38L34 30L45 29ZM9 62L12 69L19 72L12 74L9 81L6 74L0 72L6 69ZM90 52L93 59L99 62L93 64L90 71L87 64L81 62L87 59Z"/></svg>`
const btn=(a,t,c='btn',label='')=>`<button type="button" data-a="${a}" class="${c}" ${label?'aria-label="'+label+'"':''}>${t}</button>`
const ic=(k,c='')=>`<span class="ic ${c}">${icon(k,25)}</span>`
const ava=(s,i=0)=>`<span class="ava ${['','purple','green','gold'][i%4]}">${esc(s.split(/[ _]/).map(a=>a[0]).join('').slice(0,2).toUpperCase())}</span>`
const item=(a,k,t,s='',end=icon('ChevronRight',17))=>btn(a,`${k}<span class="grow">${t}<small>${s}</small></span>${end}`,'item')
const panel=t=>'<div class="panel">'+t+'</div>',stack=t=>'<div class="stack">'+t+'</div>',card=(t,c='')=>'<div class="card '+c+'">'+t+'</div>'
const section=(t,a,l='View all')=>`<div class="section"><h2>${t}</h2>${a?btn(a,l,'link'):''}</div>`
const cols=(a,b)=>'<div class="columns">'+stack(a)+stack(b)+'</div>'
const field=(t,n,v='',type='text',attr='')=>`<label>${t}<input name="${n}" value="${esc(v)}" type="${type}" ${attr}></label>`
const select=(t,n,arr,v)=>`<label>${t}<select name="${n}">${arr.map((s,i)=>'<option value="'+i+'" '+(i==v?'selected':'')+'>'+esc(s)+'</option>').join('')}</select></label>`
const check=(t,n,b)=>`<label class="flex"><input name="${n}" type="checkbox" ${b?'checked':''}>${t}</label>`
const form=(a,t,l='Save')=>`<form data-form="${a}">${t}<small id="problem" role="alert"></small><button class="btn">${l}</button></form>`
const tag=(t,c='')=>'<span class="tag '+c+'">'+t+'</span>'
const tabs=(arr,v,key)=>'<div class="tabs">'+arr.map((t,i)=>btn(key+':'+i,t,i==v?'on':'')).join('')+'</div>'
const routes={home:['Home','House'],customers:['Customers','Users'],tasks:['Follow-ups','CalendarCheck'],products:['Products','Package'],performance:['Performance','ChartNoAxesColumn'],board:['Global Leaderboard','Trophy'],academy:['SalesPilot Academy','GraduationCap'],talent:['Talent Network','BriefcaseBusiness'],profile:['Profile','UserRound'],privacy:['Privacy & terms','ShieldCheck'],customer:['Customer details','Users'],alerts:['Notifications','Bell'],setup:['Welcome','Sparkles'],team:['Company overview','Store']}
const names=['Sarah Mokoena','Thabo Nkosi','Aisha Khan','Lerato Molefe','Alex Brown','Zoe Williams','Nandi Ndlovu','Jay Patel']
let products=[['Oak double bed',2000],['Grey eyelet curtains',850],['Queen duvet set',1200],['Cotton bath towels',350],['Velvet cushion',280]].map(([name,price])=>({name,price,stock:true}))
const types=['Interested','Purchase','Question','Complaint','Follow-up']
let people=Array.from({length:48},(_,i)=>({name:names[i]||['Rene','Maya','Sam','Ava','Neo'][i%5]+' '+['Adams','Roy','Jacobs','Smith','Nkosi','Jordan','Park','Singh','Lee','Dube'][Math.floor(i/5)],product:i%5,notes:[['Interested','Asked about '+products[i%5].name.toLowerCase()]]}))
const taskDay=(offset=0,now=Date.now())=>new Date(now+7200000+offset*86400000).toISOString().slice(0,10)
let tasks=['Send bed photos','Check curtain measurements','Confirm queen sizing','Share towel colours'].map((title,i)=>({title,i,when:['09:30','11:00','14:15','16:30'][i],dueDate:taskDay()}))
const ranks=['SalesMaster_ZA','Closer_24','RetailPro','SmartSeller','TopSales','SalesPro','NovaRetail','HomeStylist']
const scores=[2450,2180,1950,1760,1620,1450,1320,1200]
const lessons=[['Build customer trust','Ask what matters most, then repeat it back.','For example, “You want curtains that block morning light and fit under R900. Is that right?”','Offer one matching option and explain why it fits.'],['3 ways to handle objections','Listen without interrupting.','Ask what feels uncertain. Is it price, fit or timing?','Offer an alternative and give the customer room to decide.'],['Turn interest into a follow-up','Agree on one next action.','Ask which channel and time work best.','Record the promise and follow through.']]
let offerStatus='', user='SalesPro',company=false,visible=true,discover=true,goal=20,count=15,sales=6,region=0,period=0,filter=0,read=false,plan='',done=new Set(),requests=new Set(),page,id,timer
function notice(s){clearTimeout(timer);$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').textContent='',2400)}
function popup(title,body){if(modal.open)modal.close();modal.innerHTML=section(title,'close',icon('X'))+body;modal.querySelector('button').ariaLabel='Close';modal.showModal();modal.scrollTop=0}
let taskSearch='',missingSetup=null,prereqSequence=0
const dueAt=t=>Date.parse(t.dueDate+'T'+t.when+':00+02:00')
function taskGroup(t,now=Date.now()){
 if(t.done)return 2
 if(dueAt(t)<now)return 3
 return t.dueDate===taskDay(0,now)?0:1
}
const sortDue=list=>[...list].sort((a,b)=>dueAt(a)-dueAt(b))
const remaining=()=>{const now=Date.now();return sortDue(tasks.filter(t=>[0,3].includes(taskGroup(t,now))))}
const ROWS_PER_PAGE=30
const listPage={customers:0,products:0,tasks:0}
const listHtml={}
const listSearch={customers:'',products:''}
let interactionDays=Object.create(null)
function resetListState(){
 for(const key of Object.keys(listPage))listPage[key]=0
 listSearch.customers='';listSearch.products='';taskSearch=''
}
const interactionsToday=()=>interactionDays[taskDay()]||0
function listWindow(key,items,renderRows){
 const size=items.length
 if(!size){listPage[key]=0;return renderRows([])}
 const last=Math.floor((size-1)/ROWS_PER_PAGE)
 listPage[key]=Math.min(last,Math.max(0,listPage[key]))
 const from=listPage[key]*ROWS_PER_PAGE,to=Math.min(from+ROWS_PER_PAGE,size)
 const previous=listPage[key]>0?btn('listpage:'+key+':-1','Previous page','btn soft'):''
 const next=listPage[key]<last?btn('listpage:'+key+':1','Next page','btn soft'):''
 const number=n=>n.toLocaleString('en-ZA').replace(/[^0-9]/g,'').replace(/\B(?=(\d{3})+(?!\d))/g,',')
 const pager='<div class="flex between" style="flex-wrap:wrap"><small role="status">Showing '+number(from+1)+'–'+number(to)+' of '+number(size)+'</small>'+previous+next+'</div>'
 return renderRows(items.slice(from,to))+pager
}
const listElement={customers:'results',products:'product-results',tasks:'task-results'}
function recordList(key,html){
 listHtml[key]=html
 return html
}
function replaceList(key,html){
 const rows=$('#'+listElement[key]);if(!rows||listHtml[key]===html)return
 rows.innerHTML=html;recordList(key,html)
}
const taskRows=()=>{
 const now=Date.now(),q=taskSearch.trim().toLowerCase()
 return listWindow('tasks',sortDue(tasks.filter(t=>taskGroup(t,now)===filter&&(!q||(t.title+' '+(people[t.i]?.name||'')).toLowerCase().includes(q)))),queue)
}
const listRows=key=>key==='customers'?customerList(listSearch.customers):key==='products'?productRows(listSearch.products):taskRows()
function refreshTaskRows(){
 const rows=$('#task-results')
 if(!rows||rows.contains?.(document.activeElement))return
 replaceList('tasks',taskRows())
}
if(typeof setInterval==='function')setInterval(()=>{if(page==='tasks'&&!modal.open&&!document.hidden)refreshTaskRows()},15000)
document.addEventListener('visibilitychange',()=>{if(page==='tasks'&&!modal.open&&!document.hidden)refreshTaskRows()})
document.addEventListener('input',e=>{
 const key={'search':'customers','product-search':'products','task-search':'tasks'}[e.target.id]
 if(!key)return
 if(key==='tasks')taskSearch=e.target.value;else listSearch[key]=e.target.value
 listPage[key]=0;replaceList(key,listRows(key))
})
function progress(){
 const today=interactionsToday(),pct=Math.round(today/goal*100)
 const yesterday=interactionDays[taskDay(-1)]
 const note=yesterday==null?'No recorded comparison for yesterday':yesterday+' logged yesterday in this tab'
 return btn('target',`<div class="flex">${icon('Target',28,'#ec3852')}<h3>Your Daily Progress</h3></div><div class="flex between"><b class="big">${today} / ${goal}</b>${tag(pct+'%')}</div><div class="track"><div style="width:${Math.min(pct,100)}%"></div></div><small>This tab · South Africa time</small><small>${note}</small>`,'card progress')
}
const metric=(a,k,t,v)=>btn(a,ic(k)+'<span>'+t+'<strong>'+v+'</strong></span>','card metric flex')
const action=(a,k,t,s,c='')=>btn(a,icon(k,33)+'<span>'+t+'<small>'+s+'</small></span>','btn action '+c)
const queue=list=>panel(sortDue(list).map(t=>{const name=people[t.i]?.name||'Customer unavailable',g=taskGroup(t);return item('task:'+tasks.indexOf(t),ava(name,t.i),esc(name),esc(t.title),tag(t.done?'Done':(g===3?'Overdue · ':'')+(t.dueDate===taskDay()?esc(t.when):esc(t.dueDate+' · '+t.when)),t.done?'green':g===3?'warn':''))}).join('')||card(taskSearch?'No matching follow-ups.':'No follow-ups here.'))
const sampleScores=[scores,[8700,9650,7810,8300,7500,6020,5030,4310],[39700,44600,40850,39500,37000,29400,24600,21700]]
function ranking(limit=8){
 let ids=ranks.map((_,i)=>i).filter(i=>i!==5||visible)
 if(region===1)ids=ids.filter(i=>[1,4,5,6].includes(i))
 if(region===2)ids=ids.filter(i=>[0,2,5,7].includes(i))
 const score=i=>sampleScores[period][i],name=i=>esc(i===5?user:ranks[i])
 ids.sort((a,b)=>score(b)-score(a))
 const winner=ids[0]
 return panel('<small>Sample leaderboard · '+['All sample sellers','Company sellers','Regional sample'][region]+' · '+['Weekly','Monthly','All-time'][period]+'</small>'+
 btn('seller:'+winner,cup+'<span class="grow">Sample leader<strong>'+name(winner)+'</strong><b>'+score(winner).toLocaleString('en-US')+' XP</b></span>','champ flex full')+
 ids.slice(0,limit).map((i,j)=>item('seller:'+i,`<span class="rank ${j<3?'win r'+(j+1):''}">${j+1}</span>`+ava(i===5?user:ranks[i],i),name(i)+(i===5?' · You':''),score(i).toLocaleString('en-US')+' sample XP')).join(''))
}
function home(){return `<div class="flex hero between"><div class="grow"><h1>Good morning,<br class="mobile"> ${esc(user)}! 🚀</h1><p>Let’s make today count.</p></div>${btn('levels',icon('Star',42,'#f6ae00','#ffce26')+'<strong>Lv. 3</strong><small>Rising Star</small>','level')}</div>`+
cols(progress()+'<div class="two">'+metric('tasks','CalendarDays','Follow-ups due',remaining().length)+metric('customers','Users','Total Customers',people.length)+'</div>'+action('add','UserRoundPlus','Add Customer','Record a new customer','orange')+action('record','Mic','Record Interaction','Type or try sample dictation')+requestShortcut()+btn('academy','<span class="circle">'+icon('Play',21,'white','white')+'</span><span class="grow">Today’s Sales Lesson<small>3 ways to handle objections · 2 min</small></span>'+icon('ChevronRight',18),'flex lesson card')+section('Explore')+panel(item('products',ic('Package'),'Products','Catalogue & price alerts')+item('talent',ic('BriefcaseBusiness','green'),'Talent Network','Discover sales professionals')),
attention()+section('Due & overdue follow-ups','tasks')+queue(remaining().slice(0,3))+section('Global leaderboard','board')+ranking(2))}
function customerList(q=''){
 const query=q.trim().toLowerCase()
 const hits=[]
 for(let i=people.length-1;i>=0;i--){
  const p=people[i],prod=products[p.product]
  if(!query||(p.name+' '+(p.phone||'')+' '+(prod?.name||'')+' '+(prod?.variant||'')).toLowerCase().includes(query))hits.push([p,i])
 }
 return listWindow('customers',hits,rows=>rows.map(([p,i])=>item('customer:'+i,ava(p.name,i),esc(p.name),esc(products[p.product]?.name||'No product selected'))).join('')||card('No matching customers.'))
}
function talent(){return section('Talent Network',page==='talent'?null:'talent')+panel(ranks.map((n,i)=>i===5&&!discover?'':item('seller:'+i,ava(i===5?user:n,i),esc(i===5?user:n),['Customer care','Closing','Homeware'][i%3]+' · '+(requests.has(i)?'Requested':'Sample seller'))).join(''))}
function academy(){return cols(card(stack('<div class="flex between">'+tag('Lesson preview','gold')+tag('2 min')+'</div>'+btn('lesson:0',icon('Play',29,'white','white'),'circle play','Play lesson preview')+'<h2>Boost Your Sales<br>Build Customer Trust</h2>'+btn('lesson:0','Start lesson','btn teal')),'video')+btn('plans',plan?'Preview plan · '+plan:'Explore Academy • R20 or R40/month','link center')+section('Lessons')+panel(lessons.map(([t],i)=>item('lesson:'+i,ic(done.has(i)?'Check':'Play','purple'),t,done.has(i)?'Completed':'2 min · Interactive preview')).join('')),talent()+card('Your privacy is our priority.<small>Share your details only when you choose.</small>','note'))}
function profile(){return cols(card('<div class="flex">'+ava(user)+'<div class="grow"><h2>'+esc(user)+'</h2><small>'+(company?'Company':'Individual')+' · Level 3</small></div>'+btn('settings',icon('Pencil'),'circle','Edit profile')+'</div>')+panel([['settings','Settings','Account & workspace'],['privacy','ShieldCheck','Privacy & terms'],['setup','Sparkles','Try onboarding'],['alerts','Bell','Notifications'],['reset','RotateCcw','Reset preview']].map(([a,k,t])=>item(a,ic(k),t)).join('')),section('Workspace')+panel((company?item('team',ic('Store'),'Company overview'):'')+['wishlist','issues','products','tasks','board','academy','talent'].map(a=>item(a,ic(routes[a][1]),routes[a][0])).join(''))+card('Interactive preview<small>Use fictional details only. Changes disappear on reload. No messages, payments or uploads.</small>'))}
const pages={
home,customer:()=>customer(),profile,academy,
customers:()=>stack(panel(item('wishlist',ic('Heart','purple'),'Customer wishlist','Requests and permissions'))+'<div class="flex"><input id="search" type="search" placeholder="Search customers or products" aria-label="Search customers" value="'+esc(listSearch.customers)+'">'+btn('add',icon('Plus'),'plus','Add customer')+'</div><div class="panel" id="results" tabindex="-1">'+recordList('customers',customerList(listSearch.customers))+'</div>'),
tasks:()=>stack(attention()+'<div class="tabs">'+[[3,'Overdue'],[0,'Today'],[1,'Upcoming'],[2,'Done']].map(([id,label])=>btn('filter:'+id,label,filter===id?'on':'')).join('')+'</div>'+'<input id="task-search" type="search" placeholder="Find by customer or task" aria-label="Find follow-ups" value="'+esc(taskSearch)+'"><div id="task-results" tabindex="-1">'+recordList('tasks',taskRows())+'</div>'+btn('newtask','Add follow-up')),
performance:()=>cols(progress()+'<div class="two">'+metric('levels','Star','Sample XP','1,450')+metric('record','ShoppingBag','Active sample sales',activeSampleSales())+'</div>'+salesCard()+panel(item('levels',ic('Award','gold'),'Level 3 · Rising Star','550 XP to Level 4')+item('academy',ic('GraduationCap','purple'),'SalesPilot Academy',done.size+' of 3 lessons complete')+item('talent',ic('Users'),'Talent Network')),section('Global leaderboard','board')+ranking(4)),
board:()=>cols(tabs(['All sellers','Company sellers','Region sample'],region,'region')+ranking(),tabs(['Weekly','Monthly','All-time'],period,'period')+card(stack('<h2>Weekly spotlight</h2><p>“Ask what matters most before showing a product. One good question can save ten minutes.”</p><b>SalesMaster_ZA</b>'+btn('tip','Draft your strategy','btn soft')))+item('levels',ic('Trophy','gold'),'How rankings work','Verified sales and XP')+btn('academy','Explore Academy')),
talent:()=>cols(talent(),card(stack('<h2>Opportunity requests</h2><p>Coastal Living · Sales associate</p><small>Midrand · Full time · R10,500/month</small>'+(offerStatus?tag(offerStatus):btn('offer','Review sample request'))))+btn('privacy','Manage visibility','btn soft')),
alerts:()=>stack(attention()+panel(item('tasks',ic('Bell'),'Follow-ups','You have '+remaining().length+' due or overdue')+item('board',ic('Trophy','gold'),'Weekly champion','Read this week’s strategy'))+btn('read',read?'All read':'Mark all as read','btn soft')),
team:()=>stack('<div class="two">'+card('<h2>86</h2>Team sales')+card('<h2>12</h2>Team members')+'</div>'+card('Monthly goal · 86%<div class="track"><div style="width:86%"></div></div>Sample team totals only. Customer details stay private.')+btn('products','Company catalogue')),
privacy:()=>stack(privacyDesk()+card(stack('<h2>My profile visibility</h2><p>Use made-up details only. The preview keeps changes in memory until reload. No account is created. No audio is captured. Buttons simulate messaging and recruitment.</p><p>Rankings and talent profiles show a username, skill and achievements. Avoid identifying usernames. Contact details and customer records stay off these screens.</p>'+btn('publicview','Preview employer view','btn soft')+form('privacy',check('Show me on the leaderboard','visible',visible)+check('Show me in talent search','discover',discover),'Save visibility')))+card('<h2>Preview terms</h2><p>Explore with fictional data. Do not enter employer or customer information. Scores, lessons and opportunities are examples. No purchases or employment agreements are available here.</p>'))
}
function render(){
 modal.close()
 let [r,n]=location.hash.slice(1).split(':')
 page=Object.hasOwn(pages,r)?r:'home';id=Number(n)
 if(!entered||page==='setup'){page='setup';$('#app').innerHTML=welcome();document.title='Welcome | SalesPilot';return}
 if(manager){$('#app').innerHTML=managerPage();return}
 if(page==='customer'&&!people[id])page='customers'
 const active=page==='customer'?'customers':page==='board'?'performance':page
 const [title,key]=routes[page]
 let links=Object.keys(routes).slice(0,9).concat(['wishlist','issues']).map((a,i)=>(i===4?'<label>Growth</label>':'')+btn(a,icon(routes[a][1])+routes[a][0],page===a?'on':'')).join('')
 let nav=['home','customers','quick','performance','profile'].map(a=>a==='quick'?btn(a,'<span class="plus">'+icon('Plus',30)+'</span>','','Quick actions'):btn(a,icon(routes[a][1],23)+routes[a][0],active===a?'on':'')).join('')
 const head=page==='home'?logo:'<div class="flex">'+btn(page==='customer'?'customers':page==='board'?'performance':'home',icon('ChevronLeft'),'','Back')+icon(key,25,page==='board'?'#ffcf24':'white')+'<h2>'+title+'</h2></div>'
 $('#app').innerHTML=`<aside>${logo}<div class="links">${links}</div>${btn('profile',ava(user)+'<div class="grow">'+esc(user)+'<small>Level 3 · Rising Star</small></div>','account flex')}</aside><main><header class="bar"><div class="mobile">${head}</div><h2 class="desktop">${title}</h2><div class="flex"><span class="tag desktop">Preview</span>${btn('alerts',icon('Bell',25),'circle '+(read?'':'bell'),'Notifications').replace('<button','<button data-n="2"')}</div></header><div class="wrap">${company?btn("settings","Company · Switch workspace","link"):""}${pages[page]()}<small class="center" style="margin-top:24px">Preview · Fictional data · Resets on reload</small></div></main><nav class="nav">${nav}</nav>`
 document.title=title+' | SalesPilot preview'
 if(page==='customer'&&$('#history-filter'))$('#history-filter').onchange=e=>{
  historyFilter=Object.hasOwn(historyLabels,e.target.value)?e.target.value:'all'
  $('#history-rows').innerHTML=historyRows(people[id],historyFilter)
 }
}
function go(a){modal.close();if(a==='tasks'&&page!=='tasks'){filter=0;taskSearch='';listPage.tasks=0}if(location.hash==='#'+a)render();else location.hash=a}
window.onhashchange=()=>{render();window.scrollTo(0,0)}
function requireSetup(kind,intent,person){
 const token=String(++prereqSequence)
 missingSetup={kind,intent,person,token}
 const allowed=kind==='customer'||canEditPreviewCatalogue()
 popup(kind==='customer'?'Add a customer first':'Add a product first',stack(
   '<p>'+ (kind==='customer'?'This action needs a customer record. Add one and we’ll bring you back here.':
   allowed?'A promotion request needs a product to track. Add one and we’ll bring you back here.':'Ask the catalogue manager to add the product before you create this request.')+'</p>'+
   (allowed?btn('continue-setup',kind==='customer'?'Add customer':'Add product'):'')+btn('close','Not now','btn soft')))
}
function resumeSetup(d,kind,index){
 const m=missingSetup
 if(!m||m.kind!==kind||d.resume_setup!==m.token)return false
 missingSetup=null
 const person=kind==='customer'?index:m.person
 const action=m.intent+(Number.isInteger(person)?':'+person:'')
 openAction(action)
 if(kind==='product'&&m.intent==='wish'){
  const product=modal.querySelector('select[name=product]')
  if(product){product.value=String(index);product.dispatchEvent(new Event('change',{bubbles:true}))}
 }
 return true
}
function openAction(a){
 const [k,v,step]=a.split(':'),i=Number(v),p=people[i],t=tasks[i],prod=products[i]
 if(k==='listpage'){
  if(!Object.hasOwn(listPage,v)||!['1','-1'].includes(step))return
  listPage[v]+=Number(step);replaceList(v,listRows(v))
  const rows=$('#'+listElement[v]);
  if(rows?.focus){rows.focus({preventScroll:true});rows.scrollIntoView({block:'nearest'})}
  return
 }
 if(k==='continue-setup'){
  const m=missingSetup;if(!m)return
  openAction(m.kind==='customer'?'add':'product')
  const target=modal.querySelector('form')
  if(target){target.querySelector?.('[name=after_save]')?.remove();target.insertAdjacentHTML('beforeend','<input type="hidden" name="resume_setup" value="'+m.token+'">')}
  return
 }
 if(!people.length&&['wish','newtask','record','problem','rights'].includes(k))return requireSetup('customer',k)
 if(k==='wish'&&!products.length)return requireSetup('product','wish',Number.isInteger(i)?i:undefined)
 if(extraAction(k,i,a,step))return
 if(Object.hasOwn(pages,k))return go(a)
 const personSelect=select('Customer','person',people.map(x=>x.name),i||0)
 const note='<label>Note<textarea required name="note" rows="3" placeholder="What happened?"></textarea></label>'
 switch(k){
 case 'close':return modal.close()
 case 'quick':return popup('Quick actions',panel([['add','UserRoundPlus','Add customer'],['record','Mic','Record interaction'],['wish','Heart','Promotion request'],['problem','AlertCircle','Record issue'],['wishlist','Tag','View wishlist'],['newtask','CalendarCheck','Add follow-up'],['product','Package','Add product'],['academy','GraduationCap','SalesPilot Academy'],['board','Trophy','Global leaderboard'],['talent','BriefcaseBusiness','Talent Network']].map(([a,k,s])=>item(a,ic(k),s)).join('')))
 case 'voice':modal.querySelector('textarea').value='Interested in grey curtains. Send two photos this afternoon.';return modal.querySelector('[data-a=voice]').innerHTML='Sample inserted · Edit above'
 case 'newtask':return popup('New follow-up',form(a,personSelect+field('Task','title','','text','required maxlength="90"')+field('Due date','dueDate',taskDay(),'date','required min="'+taskDay()+'"')+field('Time','time','14:00','time','required')+'<small>South Africa time</small>','Save follow-up'))
 case 'task':return popup('Follow-up',stack('<h2 class="ellipsis">'+esc(t.title)+'</h2>'+item('customer:'+t.i,ava(people[t.i].name),esc(people[t.i].name),'View customer')+btn('finish:'+i,t.done?'Reopen task':'Mark complete')+btn('wish:'+t.i,'Add product request','btn soft')))
 case 'finish':if(!t)return;t.done=!t.done;customerNote(t.i,t.done?'Follow-up completed':'Follow-up reopened',t.title,'followup');render();return notice(t.done?'Follow-up completed':'Follow-up reopened')
 case 'target':return popup('Daily interaction goal',form('target',field('Interactions per day','goal',goal,'number','required min="1" max="999"'),'Update goal'))
 case 'levels':return popup('Sales levels',stack(card('<h2>Level 3 · Rising Star</h2><p>1,450 of 2,000 XP</p><div class="track"><div style="width:72.5%"></div></div>550 XP to Professional','progress')+'<p>Illustrative progress only. Neither practice sales nor lessons change the sample leaderboard.</p><small>These example scores are not verified sales or earnings.</small>'+btn('board','Global leaderboard')))
 case 'region':region=i;return render()
 case 'period':period=i;return render()
 case 'filter':filter=i;listPage.tasks=0;return render()
 case 'seller':return popup(i===5?'My profile':'Seller profile',stack(card(stack('<div class="flex">'+ava(i===5?user:ranks[i],i)+'<h2 class="grow">'+esc(i===5?user:ranks[i])+'</h2></div>'+tag(['Customer care','Closing','Homeware'][i%3],'green')+'<b>'+scores[i]+' sample weekly XP</b>'))+'<small>Contact information is private.</small>'+(i===5?btn('privacy','Manage visibility'):btn('request:'+i,requests.has(i)?'Withdraw demo request':'Request introduction'))))
 case 'request':if(requests.has(i))requests.delete(i);else requests.add(i);render();return notice(requests.has(i)?'Demo request added':'Demo request withdrawn')
 case 'offer':return popup('Coastal Living',stack('<p>Sales associate · Midrand</p><p>Requested details: name and email. No personal information will be shared in this demo.</p>'+btn('simulate','Preview acceptance')+btn('decline','Decline','btn soft')))
 case 'simulate':case 'decline':offerStatus=k==='decline'?'Declined':'Accepted in demo';render();return notice(k==='decline'?'Declined in preview':'Acceptance preview · Nothing shared')
 case 'tip':return popup('Weekly strategy',form('tip','<small>Weekly champions can submit a short tip for review. Keep customer information private.</small>'+note,'Simulate submission'))
 case 'lesson':{
 const s=Number(step||1),l=lessons[i]
 return popup(l[0],stack(card('<div style="height:120px"></div>','video')+tag('Reading preview · '+s+' / 3')+'<p>'+l[s]+'</p>'+btn(s===3?'complete:'+i:'lesson:'+i+':'+(s+1),s===3?'Complete lesson':'Next')+(s>1?btn('lesson:'+i+':'+(s-1),'Previous','link'):'')))}
 case 'complete':done.add(i);go('academy');return notice('Lesson completed')
 case 'plans':return popup('Academy add-on',stack('<p>Preview monthly plans. No billing or real subscription.</p>'+item('plan:20',ic('BookOpen'),'Basic · R20','Weekly lessons')+item('plan:40',ic('Crown','gold'),'Plus · R40','Full library and quizzes')+(plan?btn('plan','Clear selection','btn soft'):'')))
 case 'plan':plan=v?'R'+v+'/month':'';return render()
 case 'read':read=true;return render()
 case 'reset':return popup('Reset preview?',stack('<p>Discard your sample changes and restore the original demo.</p>'+btn('confirm','Reset demo')+btn('close','Cancel','btn soft')))
 case 'confirm':return location.reload()
 }}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)openAction(b.dataset.a)})
document.addEventListener('submit',e=>{
 e.preventDefault()
 const d=Object.fromEntries(new FormData(e.target)),[a,v]=e.target.dataset.form.split(':'),i=Number(v),p=people[d.person]
 if(e.submitter?.name==='after_save')d.after_save=e.submitter.value
 if(extraSave(a,i,d,e.target))return
 switch(a){
 case 'newtask':{
  const time=d.time||'',date=d.dueDate||'',title=(d.title||'').trim()
  if(!title||d.person==null||d.person===''||!people[+d.person])return error('Select a customer and enter a task.')
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<taskDay()||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return error('Choose a valid due date and time.')
  const task={title,i:+d.person,when:time,dueDate:date};tasks.unshift(task);customerNote(task.i,'Follow-up scheduled',title+' · '+date+' at '+time+' SAST','followup')
  go('tasks');filter=taskGroup(task);taskSearch='';listPage.tasks=0;if(page==='tasks')render();break
 }
 case 'target':goal=+d.goal;render();break
 case 'privacy':visible=!!d.visible;discover=!!d.discover;go('profile');break
 case 'tip':modal.close();return notice('Preview only · Nothing published')
 }
 notice('Saved in preview')
})
