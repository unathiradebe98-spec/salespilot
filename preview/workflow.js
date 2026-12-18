// Requests are both the permission record and the single source for the action queue.
const triggers=['Promotion starts','Any price drop','At or below budget','Back in stock']
const channels=['Phone call','WhatsApp','Email']
const modes=['Individual','Company · Salesperson','Company · Manager']
const rights=['Access','Correction','Object to contact','Deletion review','Report a privacy concern']
const dateKey=(offset=0)=>taskDay(offset)
const money=n=>'R'+Number(n).toLocaleString('en-ZA',{maximumFractionDigits:2})
const normal=v=>String(v||'').trim().toLowerCase()
const digits=v=>String(v||'').replace(/\D/g,'').replace(/^27(?=\d{9}$)/,'0')
const dest=(p,ch)=>ch===2?normal(p.email):digits(p.phone)
const mask=(v,ch)=>!v?'Missing':ch===2?'•••@'+esc(v.split('@').pop()):'••• '+esc(v.slice(-4))
const labelOf=p=>p.name+' · '+p.variant
const activeOffer=p=>p.offer&&p.offer.from<=dateKey()&&p.offer.until>=dateKey()
const priceOf=p=>activeOffer(p)?p.offer.price:p.price
const requiredCheck=(title,name)=>check(title,name,false).replace('type="checkbox"','type="checkbox" required')
const empty=t=>'<div class="empty">'+esc(t)+'</div>'
const group=(html,msg)=>panel(html||empty(msg))
const next=(a,msg)=>{go(a);notice(msg)}
function error(text){
 const el=$('#problem')
 if(el){el.textContent=text;el.scrollIntoView({block:'nearest'})}
 else notice(text)
}
let entered=false,manager=false,previewCatalogueOwner=false, draft=null, selected=0
const canEditPreviewCatalogue=()=>!company||manager||previewCatalogueOwner
let wishes=[],cases=[],tickets=[],ledger=[],sampleSaleFilter=0
const sampleSaleStatuses=['Reported','Verified (demo)','Returned','Disputed']
const activeSampleSales=()=>ledger.filter(x=>x.status==='Reported'||x.status==='Verified (demo)').length
const policyLabel=s=>s==='Ready'?'Ready for you to contact':s==='Completed'?'Contact recorded':s
const sampleHistoryTime=()=>dateKey()+' '+new Date(Date.now()+7200000).toISOString().slice(11,16)+' SAST'
function permissionEvent(w,message){w.history.push(sampleHistoryTime()+' · '+message)}
function closePermission(w,status,reason){w.end=status;w.retry=null;permissionEvent(w,reason)}
products.forEach((p,i)=>Object.assign(p,{variant:['Double · Oak','140 × 220 cm','Queen','Ocean blue','45 cm'][i],restock:0}))
products.push({name:'Oak double bed',variant:'Double · Walnut',stock:true,price:2200,restock:0})
people.push({name:'Petronella',phone:'0000000000',product:0,notes:[['Request','One phone call when the oak bed goes on promotion.']]})
function makeWish(person,product,trigger,channel,budget,review,source){
 const p=products[product]
 return {person,product,trigger,channel,budget,review,source,original:priceOf(p),stockEvent:p.restock,
  destination:dest(people[person],channel),seller:user,store:company?'Company':'Individual',created:dateKey(),history:[sampleHistoryTime()+' · Permission confirmed · '+channels[channel]+' once · '+source]}
}
wishes.push(makeWish(48,0,0,0,0,dateKey(30),'In store'))
function snapshot(){return {people,products,tasks,wishes,cases,tickets,ledger,count,sales,goal,interactionDays}}
const spaces=[snapshot(),{people:[{name:'Mpho Dube',product:0,notes:[]},{name:'S. Daniels',product:1,notes:[]}],
 products:products.slice(1,4).map(x=>({...x})),tasks:[],wishes:[],cases:[],tickets:[],ledger:[],count:0,sales:0,goal:20,interactionDays:Object.create(null)}]
function switchMode(mode){
 spaces[+company]=snapshot()
 company=mode>0;manager=mode===2
 ;({people,products,tasks,wishes,cases,tickets,ledger,count,sales,goal,interactionDays}=spaces[+company]);resetListState()
 draft=null;renewing=null;missingSetup=null;sampleSaleFilter=0;selected=filter=0;modal.close();modal.innerHTML=''
}
const openCase=i=>cases.some(c=>c.person===i&&!c.closed)
function requestStatus(w){
 const p=products[w.product],person=people[w.person]
 if(w.end)return w.end
 if(person.block)return 'Contact stopped'
 if(w.review<dateKey())return 'Expired'
 if(w.destination!==dest(person,w.channel)||!w.destination||w.changed)return 'Reconfirm contact'
 if(openCase(w.person))return 'Issue open'
 if(w.hold)return 'Review required'
 if(!p.stock)return 'Sold out'
 if(w.retry>dateKey())return 'Retry '+w.retry
 const match=[activeOffer(p),priceOf(p)<w.original,priceOf(p)<=w.budget,p.restock>w.stockEvent][w.trigger]
 return match?'Ready':'Waiting'
}
function bucket(w){
 const s=requestStatus(w)
 return w.end?3:s==='Ready'?0:s==='Waiting'||s.startsWith('Retry')?1:2
}
function wishRows(list){
 return group(list.map(w=>{
 const s=requestStatus(w)
 return item('detail:'+wishes.indexOf(w),ic(w.channel===0?'Phone':w.channel===1?'MessageCircle':'Mail',s==='Ready'?'green':''),
 esc(people[w.person].name),esc(labelOf(products[w.product]))+' · '+channels[w.channel],tag(esc(policyLabel(s)),['green','','warn','purple'][bucket(w)]))
 }).join(''),'No requests here yet.')
}
function attention(){
 const n=wishes.filter(w=>!bucket(w)).length,m=cases.filter(c=>!c.closed).length
 return panel(item('inbox',ic('Phone','green'),'Promotion alerts',n+' ready · '+wishes.filter(w=>!w.end).length+' open requests',tag('Review','green'))+
 item('issues',ic('AlertCircle',m?'warn':'purple'),'Service issues',m?m+' need attention':'All clear'))
}
function requestShortcut(){return btn('wish',icon('Heart')+' Add promotion request','btn soft')}
const historyLabels={all:'All activity',interaction:'Interactions and customer details',permission:'Product requests',followup:'Follow-ups'}
let historyFilter='all',historyCustomer=null
function customerNote(person,title,text,kind='interaction'){
 const p=people[person];if(p)p.notes.unshift([title,text,sampleHistoryTime(),kind])
}
function historyRows(p,filter){
 return group(p.notes.filter(([title,,stamp,kind])=>filter==='all'||filter===(kind||(title==='Request'?'permission':'interaction'))).map(([title,text,stamp])=>
 '<div class="item">'+ic('MessageCircle')+'<div class="grow"><b>'+esc(title)+'</b><small>'+esc(text)+'</small><small>'+esc(stamp||'Sample entry · Date not recorded')+'</small></div></div>').join(''),
 filter==='all'?'No customer activity yet.':'No matching activity.')
}
function startCustomerFollowup(index){
 const route='customer:'+index
 if(location.hash==='#'+route){render();openAction('newtask:'+index);return}
 window.addEventListener('hashchange',()=>{if(location.hash==='#'+route)openAction('newtask:'+index)},{once:true})
 go(route)
}
function customer(){
 const p=people[id]
 if(historyCustomer!==p){historyCustomer=p;historyFilter='all'}
 const statusText=p.block?'Contact stopped':openCase(id)?'Offers paused':'No general marketing'
 return cols(card(stack('<div class="flex">'+ava(p.name,id)+'<h2 class="grow">'+esc(p.name)+'</h2>'+btn('edit:'+id,icon('Pencil'),'circle','Edit customer')+'</div>'+
 tag(statusText,p.block?'warn':'green')+'<small>'+[p.phone?mask(digits(p.phone),0):'No phone',p.email?mask(p.email,2):'No email'].join(' · ')+'</small>'+
 btn('newtask:'+id,'Set follow-up')+btn('record:'+id,'Record interaction','btn soft')+btn('wish:'+id,'Add request','btn soft')))+
 section('Wishlist & permissions')+wishRows(wishes.filter(w=>w.person===id))+
 btn('rights:'+id,'Customer privacy request','link')+(!p.block?btn('halt:'+id,'Stop all promotion contact','danger'):''),
 section('Follow-ups')+queue(tasks.filter(t=>t.i===id))+
 section('Service issues','problem:'+id,'Log issue')+caseRows(cases.filter(c=>c.person===id))+
 '<section aria-label="Customer history">'+section('Customer history')+
 '<label>Filter customer history<select id="history-filter">'+Object.entries(historyLabels).map(([key,label])=>'<option value="'+key+'"'+(key===historyFilter?' selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
 '<div id="history-rows">'+historyRows(p,historyFilter)+'</div></section>')
}
function caseRows(list){
 return group(list.map(c=>item('case:'+cases.indexOf(c),ic('AlertCircle',c.closed?'green':'warn'),esc(people[c.person].name),c.closed?'Resolved':'Service follow-up · Offers paused')).join(''),'No issues recorded.')
}
function privacyDesk(){
 return section('Customer privacy','rights','New request')+
 group(tickets.map((t,i)=>item('ticket:'+i,ic('ShieldCheck'),esc(people[t.person].name),rights[t.kind]+' · '+esc(t.owner)+' · '+t.date,tag(t.closed?'Reviewed':'Open'))).join(''),'No privacy requests.')+
 btn('wishlist','Review product permissions','btn soft')
}
function salesCard(){
 const filtered=ledger.filter(s=>sampleSaleFilter===0||s.status===sampleSaleStatuses[sampleSaleFilter-1])
 return section('Sample sales history')+tabs(['All','Reported','Verified demo','Returned','Disputed'],sampleSaleFilter,'sampleSaleFilter')+
 '<small>'+filtered.length+' of '+ledger.length+' sample entries · Active excludes returned and disputed sales. Not verified revenue.</small>'+
 group(filtered.map(s=>item('sale:'+ledger.indexOf(s),ic('ShoppingBag'),esc(labelOf(products[s.product])),s.status+' · '+(s.recorded||'Sample entry'))).join(''),
 ledger.length?'No sample entries match this status.':'Log a sample purchase to see it here. No practice sale earns XP.')
}
function productRows(q=''){
 const query=q.trim().toLowerCase()
 const matches=products.map((p,i)=>[p,i]).filter(([p])=>!query||labelOf(p).toLowerCase().includes(query))
 return listWindow('products',matches,rows=>panel(rows.map(([p,i])=>item('product:'+i,ic('Package',activeOffer(p)?'green':''),esc(labelOf(p)),
 money(priceOf(p))+' · '+(!p.stock?'Sold out':'In stock')+(p.offer?' · '+(activeOffer(p)?'Promo ends '+p.offer.until:p.offer.from>dateKey()?'Starts '+p.offer.from:'Ended'):''),
 icon('ChevronRight',18))).join('')||card('No matching products.')))
}
function previewCatalogue(){
 return stack('<input id="product-search" type="search" aria-label="Search catalogue" placeholder="Find a product or variant" value="'+esc(listSearch.products)+'">'+
 '<div id="product-results" tabindex="-1">'+recordList('products',productRows(listSearch.products))+'</div>')
}
Object.assign(routes,{wishlist:['Customer wishlist','Heart'],issues:['Service issues','AlertCircle']})
Object.assign(pages,{
 wishlist:()=>stack(tabs(['Ready','Waiting','Blocked','History'],selected,'bucket')+wishRows(wishes.filter(w=>bucket(w)===selected))+requestShortcut()+btn('products','Manage products & offers','btn soft')),
 issues:()=>stack(btn('problem','Log a service issue')+caseRows(cases)),
 products:()=>cols(previewCatalogue(),(canEditPreviewCatalogue()?btn('product','Add product'):'')+card(stack('<h2>Promotion alerts</h2><p>Choose a product to start a promotion. A normal price correction won’t trigger a promotion request.</p>'+btn('inbox','Review alerts','btn teal')+(!canEditPreviewCatalogue()?'<small>Only a catalogue manager can edit offers.</small>':''))))
})
function managerPage(){
 return '<div class="manage">'+stack(logo+section('Manager preview','settings','Switch workspace')+
 '<div class="two">'+card('<h2>'+activeSampleSales()+'</h2>Active sample sales')+card('<h2>'+interactionsToday()+'</h2>Interactions logged today')+'</div>'+
 card('Company totals only. Customer lists, notes and call requests stay in the salesperson workspace.','note')+
 section('Company catalogue','product','Add product')+previewCatalogue()+btn('settings','Return to workspace options','btn soft'))+'</div>'
}
function welcome(){
 return '<div class="welcome">'+stack(logo+'<div class="intro"><div class="eyebrow">SalesPilot by Narwhal · Preview</div><h1>Every promise,<br>remembered.</h1><p>Record a visit, set a goal and follow up when the right offer arrives.</p></div>'+
 card(stack('<h2>Try Petronella’s request</h2><p>She asked for one phone call when the oak bed goes on promotion. Open Products to try it.</p>'+btn('demo','Explore sample dashboard '+icon('ArrowRight'),'btn teal')+btn('onboard','Set up a demo profile','btn soft')+btn('terms','Privacy & preview terms','link center')))+
 '<small>Fictional data only. Changes reset on refresh. No messages or payments leave this preview.</small>')+'</div>'
}
const personField=i=>select('Customer','person',people.map(p=>p.name),i??people.length-1)
const productField=i=>select('Product & variant','product',products.map(p=>labelOf(p)+' · '+money(priceOf(p))),i??0)
const options=()=>select('Workspace','mode',modes,manager?2:+company)
const username=()=>field('Username','user',user,'text','required maxlength="20" pattern="[a-zA-Z0-9_]+"')
const visibility=()=>check('List my username on global rankings','visible',visible)+check('Include my profile in talent discovery','discover',discover)
const privacyText='<p>Use fictional names and contact details. This demo keeps changes in memory until refresh. It never sends messages or records audio.</p><p>Rankings and talent discovery are optional and start off in this preview. Enabling either can show your demo username and sample achievements. A reused username may identify you. Customer records stay off both lists.</p><p>All offers, subscriptions and job introductions are simulations. No account or agreement is created.</p>'
function openWish(i,d={}){
 const person=d.person??i??people.length-1
 const p=people[person]
 popup('Add a request',form('wish',personField(person)+productField(d.product??p.product)+
 select('Notify when','trigger',triggers,d.trigger||0)+
 '<div id="budget">'+field('Maximum price (R)','budget',d.budget,'number','min="0.01" step=".01"')+'</div>'+
 select('Contact once via','channel',channels,d.channel||0)+
 '<div id="contactHint"></div>'+select('Requested via','source',['In store','Phone','Customer message'],d.source||0)+
 field('Review by','review',d.review||dateKey(30),'date','required min="'+dateKey()+'"')+
 '<small>Missing contact details? Edit the customer first, or keep an internal note.</small>'+btn('changePerson','Edit contact details','link'),'Review request'))
 const f=modal.querySelector('form')
 function update(){
 const ch=+f.elements.channel.value,who=people[f.elements.person.value]
 $('#contactHint').innerHTML=tag(mask(dest(who,ch),ch))
 $('#budget').hidden=f.elements.trigger.value!=='2'
 f.elements.budget.disabled=$('#budget').hidden
 }
 f.onchange=update;update()
}
function detail(i){
 const w=wishes[i],p=products[w.product],s=requestStatus(w),person=people[w.person],cost=priceOf(p)
 const info=tag(policyLabel(s),bucket(w)===0?'green':'purple')+'<h2>'+esc(labelOf(p))+'</h2><p>'+triggers[w.trigger]+(w.trigger===2?' · '+money(w.budget):'')+'<br>'+channels[w.channel]+' once · '+mask(w.destination,w.channel)+'</p><small>Confirmed '+w.created+' · '+esc(w.source)+' · '+esc(w.seller)+' · '+w.store+'<br>Review by '+w.review+'</small>'
 const script=s==='Ready'?card(stack('<b>'+channels[w.channel]+' preview</b><p>Hi '+esc(person.name)+', you asked about the '+esc(labelOf(p))+'. '+(activeOffer(p)?'It’s on promotion. ':'')+'It’s in stock at '+money(cost)+'.'+(cost<w.original?' Previously '+money(w.original)+'. You save '+money(w.original-cost)+'.':'')+' Would you like more details?</p><small>Simulation only · No contact made</small>'),'note')+btn('reached:'+i,'Mark reached')+btn('retry:'+i,'Try later','btn soft'):''
 popup(esc(person.name),stack(info+script+(w.end?'':(s==='Review required'?btn('release:'+i,'Reviewed · Resume request'):'')+
 (s==='Reconfirm contact'||s==='Expired'?btn('renew:'+i,'Review new permission'):'')+
 btn('bought:'+i,'Record purchase','btn soft')+btn('stop:'+i,'Stop this request','danger'))+
 btn('customer:'+w.person,'View customer','link')+section('Permission history')+'<small>Sample activity for this one request. Contact details stay masked.</small>'+w.history.map(x=>'<small>'+esc(x)+'</small>').join('')))
}
function productEditor(i){
 const p=products[i]
 if(!canEditPreviewCatalogue())return popup('Company product',stack('<h2>'+esc(labelOf(p))+'</h2>'+money(priceOf(p))+'<p>Only a catalogue manager can edit company prices.</p>'+btn('close','Done','btn soft')))
 const today=dateKey()
 popup(p?'Product & offers':'New product',stack((p?'<h2>'+esc(labelOf(p))+'</h2>'+
 (p.offer?card(stack('Offer · '+money(p.offer.price)+'<small>'+p.offer.from+' to '+p.offer.until+'</small>'+btn('end:'+i,'Remove offer','danger')),'note'):'')+
 btn('promo:'+i,p.offer?'Edit promotion':'Start promotion','btn teal'):'')+
 form(p?'product:'+i:'product',(p?'':field('Product name','name','','text','required maxlength="45"')+field('Variant','variant','','text','required maxlength="30"'))+
 field('Regular price (R)','price',p?.price,'number','required min="0.01" step=".01"')+check('In stock','stock',p?.stock??true),'Save product')))
}
function extraAction(k,i,a,step){
 const j=Number.isInteger(i)?i:undefined,p=people[i],w=wishes[i],prod=products[i]
 switch(k){
 case 'demo':entered=true;go('home');break
 case 'terms':popup('Preview terms',stack(privacyText+btn('onboard','Set up a demo profile')));break
 case 'onboard':popup('Create a demo profile',form('setup',username()+options()+privacyText+visibility()+requiredCheck('I accept the preview terms','accepted'),'Continue'));break
 case 'settings':popup('Workspace settings',form('settings',username()+options()+'<small>Switching keeps your sample lists separate. Manager mode shows company totals and catalogue controls.</small>','Apply'));break
 case 'publicview':popup('Employer view',stack(discover?card('<h2>'+esc(user)+'</h2><p>Homeware · Rising Star</p><small>1,450 sample XP · Contact details hidden</small>'):empty('Hidden from talent search.')+btn('close','Done')));break
 case 'bucket':selected=i;render();break
 case 'inbox':selected=0;go('wishlist');break
 case 'wishlist':selected=wishes.some(x=>!bucket(x))?0:wishes.some(x=>bucket(x)===1)?1:wishes.some(x=>bucket(x)===2)?2:3;go('wishlist');break
 case 'add':case 'edit':{
 const editor=form(a,'<small>Fictional data only. Saving a number does not grant marketing permission.</small>'+field('Name or nickname','name',p?.name,'text','maxlength="45"')+field('Phone','phone',p?.phone,'tel','maxlength="20"')+field('Email','email',p?.email,'email')+select('Product interest','product',['No selection',...products.map(labelOf)],p?p.product+1:0),'Save customer')
 popup(p?'Edit customer':'Add Customer',k==='add'?editor.replace('</form>','<button class="btn soft" type="submit" name="after_save" value="followup">Save and set follow-up</button></form>'):editor);break}
 case 'record':case 'problem':
 popup(k==='record'?'Record Interaction':'Service issue',form('record',personField(j??0)+select('Interaction type','type',types,k==='problem'?3:0)+(products.length?productField(p?.product):'<small>No products yet. You can still log notes.</small><input type="hidden" name="product" value="-1">')+
 '<label>Private note<textarea required rows="3" name="note" placeholder="What did you agree?"></textarea></label>'+btn('voice',icon('Mic')+' Try sample dictation','btn soft')+'<small>Review and edit the note before saving. No microphone access.</small>'+check('Add a reminder for today','follow',false),'Save interaction'));break
 case 'wish':renewing=null;draft=null;openWish(j);break
 case 'changePerson':openAction('edit:'+modal.querySelector('form').elements.person.value);break
 case 'revise':openWish(null,draft.data);break
 case 'renew':if(!w||!['Reconfirm contact','Expired'].includes(requestStatus(w)))return true;renewing=i;openWish(w.person,{product:w.product,trigger:w.trigger,channel:w.channel,budget:w.budget});break
 case 'detail':detail(i);break
 case 'stop':if(!w||w.end)return true;closePermission(w,'Withdrawn','Withdrawn · this request');customerNote(w.person,'Permission withdrawn',labelOf(products[w.product]),'permission');render();notice('Request stopped');break
 case 'halt':popup('Stop all promotion contact?',stack('This withdraws promotion requests linked to this customer record for '+esc(p.name)+'. Service issues remain available.'+btn('haltYes:'+i,'Confirm stop','danger')+btn('close','Cancel','btn soft')));break
 case 'haltYes':halt(i);render();notice('All promotion requests withdrawn');break
 case 'release':if(requestStatus(w)==='Review required'){w.hold=false;permissionEvent(w,'Reviewed after issue resolution')};detail(i);break
 case 'reached':case 'retry':
 if(requestStatus(w)!=='Ready'){detail(i);break}
 if(k==='retry')popup('Schedule retry',form('retry:'+i,field('Retry date','date',dateKey(1),'date','required min="'+dateKey(1)+'" max="'+w.review+'"')+'<small>Choose a future date within the request period. Offers are checked again before contact.</small>'))
 else{closePermission(w,'Completed','Contact recorded by salesperson · no message sent by SalesPilot');customerNote(w.person,'Contact recorded',labelOf(products[w.product]),'permission');render();notice('One-time request completed')}
 break
 case 'bought':purchase(w.person,w.product);render();notice('Purchase recorded');break
 case 'case':{
 const c=cases[i]
 popup('Service issue',stack('<p class="ellipsis">'+esc(c.note)+'</p>'+btn('customer:'+c.person,'Open customer','link')+(c.closed?'Resolved':btn('resolve:'+i,'Resolve issue'))));break}
 case 'resolve':{
 const c=cases[i];c.closed=true;customerNote(c.person,'Issue resolved','Service issue marked resolved');render();notice('Review paused requests before resuming');break}
 case 'rights':popup('Customer privacy',form('rights',personField(j)+select('Request type','kind',rights,0)+'<small>Objections and deletion requests stop promotion contact immediately. This demo logs the review only.</small>','Log request'));break
 case 'ticket':popup('Privacy review',stack(esc(people[tickets[i].person].name)+' · '+rights[tickets[i].kind]+btn('customer:'+tickets[i].person,'Open customer','link')+(tickets[i].closed?'Reviewed':btn('reviewed:'+i,'Mark reviewed'))));break
 case 'reviewed':tickets[i].closed=true;render();break
 case 'sampleSaleFilter':if(Number.isInteger(i)&&i>=0&&i<=sampleSaleStatuses.length){sampleSaleFilter=i;render()}break
 case 'sale':popup('Sample sale',form(a,select('Status','status',sampleSaleStatuses,sampleSaleStatuses.indexOf(ledger[i].status))+'<small>Practice changes never award XP.</small>'));break
 case 'product':productEditor(j);break
 case 'promo':popup('Schedule promotion',form(a,'<h2>'+esc(labelOf(prod))+'</h2>Regular price · '+money(prod.price)+field('Offer price (R)','price',prod.offer?.price??(prod.price*.75).toFixed(2),'number','min="0.01" step=".01" required')+field('Starts','from',prod.offer?.from||dateKey(),'date','required')+field('Ends (inclusive)','until',prod.offer?.until||dateKey(7),'date','required')+'<small>Only matching requests can become ready. No messages will be sent.</small>','Save promotion'));break
 case 'end':delete prod.offer;render();notice('Offer removed');break
 default:return false
 }
 return true
}
function halt(person){
 people[person].block=true
 wishes.filter(w=>w.person===person&&!w.end).forEach(w=>closePermission(w,'Withdrawn','Promotion contact stopped for this customer record'))
}
function purchase(person,product){
 sales++;ledger.unshift({person,product,status:'Reported',recorded:dateKey()})
 customerNote(person,'Purchase recorded',labelOf(products[product]))
 wishes.filter(w=>w.person===person&&w.product===product&&!w.end).forEach(w=>closePermission(w,'Purchased','Purchase logged · request closed'))
}
function extraSave(k,i,d){
 const person=+d.person,product=+d.product,p=people[person],prod=products[i]
 const reject=msg=>{error(msg);return true}
 switch(k){
 case 'setup':case 'settings':
 if(k==='setup'){if(!d.accepted)return reject('Read and accept the preview terms.');visible=!!d.visible;discover=!!d.discover}
 user=d.user.trim()||'SalesPro';entered=true;switchMode(+d.mode);go('home');break
 case 'add':case 'edit':{
 const index=k==='add'?people.length:i,old=people[index]
 const changed={...old,name:d.name.trim()||'Walk-in '+(index+1),phone:d.phone.trim(),email:d.email.trim(),product:product-1,notes:old?.notes||[]}
 if(changed.phone&&digits(changed.phone).length<7)return reject('Enter a valid sample number or leave it blank.')
 if(people.some((x,j)=>j!==index&&((changed.phone&&digits(x.phone)===digits(changed.phone))||(changed.email&&normal(x.email)===normal(changed.email)))))return reject('That phone or email already exists. Search Customers to open the record.')
 wishes.filter(w=>w.person===index&&!w.end&&old&&dest(changed,w.channel)!==dest(old,w.channel)).forEach(w=>{w.changed=true;permissionEvent(w,'Contact changed · fresh permission required')})
 people[index]=changed
 if(!old)customerNote(index,'Customer added','Customer details saved in this preview')
 else if(old.name!==changed.name||old.phone!==changed.phone||old.email!==changed.email||old.product!==changed.product)customerNote(index,'Customer details updated','Profile details changed')
 if(resumeSetup(d,'customer',index))break
 if(k==='add'&&d.after_save==='followup'){startCustomerFollowup(index);break}
 next('customer:'+index,'Customer saved');break}
 case 'wish':{
 if(renewing!==null&&(wishes[renewing].person!==person||wishes[renewing].product!==product))return reject('Keep the original customer and product when renewing. Create a separate request for another item or customer.')
 if(d.person===''||!p||d.product===''||!products[product])return reject('Choose a customer and a product.')
 const channel=+d.channel,trigger=+d.trigger,address=dest(p,channel)
 if(p.block)return reject('This customer has stopped promotion contact.')
 if(!address||channel!==2&&address.length<7)return reject('Add the requested contact method before continuing.')
 if(d.review<dateKey())return reject('The review date is in the past.')
 if(trigger===2&&!(+d.budget>0))return reject('Enter a maximum price.')
 if(wishes.some((w,j)=>j!==renewing&&w.person===person&&w.product===product&&!w.end))return reject('This product already has a request. Open the existing permission first.')
 const w=makeWish(person,product,trigger,channel,+d.budget||0,d.review,['In store','Phone','Customer message'][d.source])
 draft={w,data:d,previous:renewing===null?null:wishes[renewing]}
 const readback=['a promotion starts','the price drops below '+money(w.original),'the price reaches '+money(w.budget)+' or less','it is back in stock'][trigger]
 popup('Confirm permission',form('approve',card(stack('<b>'+esc(p.name)+'</b>'+esc(labelOf(products[product]))+tag(channels[channel]+' · '+mask(address,channel),'green')+'<small>Review by '+w.review+' · '+w.source+'</small>'),'progress')+
 '<p>“May we contact you once by '+channels[channel]+' about this exact item when '+readback+'? We’ll use your details for this request only. You can ask us to stop at any time.”</p>'+
 requiredCheck('Customer confirmed this request','confirmed')+btn('revise','Edit request','link'),'Save permission'));break}
 case 'approve':{
 if(!draft||!d.confirmed)return reject('Confirmation is required.')
 const {w,previous}=draft
 const customer=people[w.person]
 if(!customer||customer.block||!products[w.product]||!w.destination||dest(customer,w.channel)!==w.destination||w.review<dateKey()||
   (previous&&(!wishes.includes(previous)||!['Reconfirm contact','Expired'].includes(requestStatus(previous))))||
   wishes.some(x=>x!==previous&&!x.end&&x.person===w.person&&x.product===w.product)){
   draft=null;renewing=null;return reject('This request changed. Review the customer contact, product and permission again.')
 }
 if(previous){closePermission(previous,'Replaced','Replaced by newly confirmed permission');permissionEvent(w,'Renewed permission · earlier request stays in History')}
 wishes.unshift(w);customerNote(w.person,'Request confirmed',channels[w.channel]+' · '+labelOf(products[w.product]),'permission')
 draft=null;renewing=null;next('customer:'+w.person,'Request saved');break}
 case 'retry':{
 const w=wishes[i];if(requestStatus(w)!=='Ready'||d.date<=dateKey()||d.date>w.review)return reject('Choose a valid future date before the request expires.')
 w.retry=d.date;permissionEvent(w,'Retry scheduled for '+d.date);render();notice('Retry scheduled');break}
 case 'record':{
 if(!p)return reject('Choose a customer.')
 if(!d.note.trim())return reject('Add a short note.')
 if(d.type==='1'&&!products[product])return reject('Add or choose a product before recording a sale.')
 customerNote(person,types[d.type],d.note);count++;const logged=taskDay();interactionDays[logged]=(interactionDays[logged]||0)+1
 if(d.type==='1')purchase(person,product)
 if(d.type==='3'){
 cases.unshift({person,note:d.note})
 wishes.filter(w=>w.person===person&&!w.end).forEach(w=>{w.hold=true;permissionEvent(w,'Paused while a service issue is open')})
 }
 if(d.follow||d.type==='4'){
  const task={i:person,title:d.type==='3'?'Service follow-up':'Review promise',when:new Date(Date.now()+7200000).toISOString().slice(11,16),dueDate:taskDay()}
  tasks.unshift(task);customerNote(person,'Follow-up scheduled',task.title+' · '+task.dueDate+' at '+task.when+' SAST','followup')
 }
 next('customer:'+person,'Interaction saved');break}
 case 'rights':
 tickets.unshift({person,kind:+d.kind,owner:user,date:dateKey()})
 if([2,3].includes(+d.kind))halt(person)
 next('privacy','Request logged');break
 case 'sale':{
 const s=ledger[i],status=sampleSaleStatuses[d.status]
 if(!s||!status)return reject('Select a sample sale status.')
 s.status=status;render();break}
 case 'product':case 'promo':{
 if(!canEditPreviewCatalogue())return reject('Only a catalogue editor may change company prices.')
 const price=+d.price
 if(!Number.isFinite(price)||price<=0)return reject('Enter a valid price.')
 if(k==='promo'){
 if(price>=prod.price||d.until<d.from||d.until<dateKey())return reject('Use a lower price and a valid date range.')
 prod.offer={price,from:d.from,until:d.until,editor:user}
 }else if(prod){
 if(prod.offer&&prod.offer.price>=price)return reject('Remove the offer first or set a higher regular price.')
 if(!prod.stock&&d.stock)prod.restock++
 prod.price=price;prod.stock=!!d.stock
 }else{
 if(!d.name.trim()||!d.variant.trim())return reject('Enter a product and variant.')
 if(products.some(x=>normal(x.name)===normal(d.name)&&normal(x.variant)===normal(d.variant)))return reject('This variant already exists.')
 products.push({name:d.name.trim(),variant:d.variant.trim(),price,stock:!!d.stock,restock:0})
 if(resumeSetup(d,'product',products.length-1))break
 }
 render()
 if(manager)notice('Company catalogue updated')
 else popup('Catalogue updated',stack('<h2>'+wishes.filter(w=>w.product===i&&!bucket(w)).length+' ready for this item</h2><p>Each permission generates at most one task. No messages sent.</p>'+btn('inbox','Review ready requests')+btn('close','Back to products','btn soft')))
 break}
 default:return false
 }
 return true
}
let renewing=null
render()
