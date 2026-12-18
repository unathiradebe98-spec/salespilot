export const topicNames={sales:"Sales",life:"Life & Motivation",faith:"Faith & God"};
const lines={
 sales:[
 "A follow-up works best when it keeps a promise the customer remembers.",
 "Ask what matters before deciding what to show.",
 "A useful answer earns more trust than a fast pitch.",
 "Tell customers what a product cannot do as clearly as what it can.",
 "Write down the reason they came in, not just what they looked at.",
 "A good recommendation often starts with one more question.",
 "If you promise to call, put the time in your calendar.",
 "A clear price is part of good service.",
 "Give the customer room to think without making them start over.",
 "Explain the trade-off, then let the customer choose.",
 "When stock is uncertain, check first and promise second.",
 "A return visit is often won in the first conversation.",
 "A thoughtful no is better than a sale that leaves someone disappointed.",
 "A short recap can save a customer from telling the same story twice.",
 "Let the customer hear their own priorities in your recommendation."
 ],
 life:[
 "One honest conversation is progress.",
 "Give the next small task your full attention.",
 "A slow morning does not have to decide the whole day.",
 "Take the break before fatigue starts making decisions.",
 "Notice the thing that went better than yesterday.",
 "Some days the win is keeping one promise to yourself.",
 "Do what you can well; leave room to learn the rest.",
 "Make the next step small enough to start now.",
 "Being kind and being clear can happen in the same sentence.",
 "Progress is easier to see when you write down what changed.",
 "Repeat the habit that helped, not just the result you liked.",
 "You can change your plan without giving up on the goal.",
 "When everything feels urgent, pick the one thing you can finish.",
 "Let a mistake teach you without letting it name you.",
 "A good day can begin again after a difficult hour."
 ],
 faith:[
 "Let faith guide how patiently you serve today.",
 "A quiet prayer can make room for a more patient reply.",
 "Let gratitude notice what hurry misses.",
 "Ask God for wisdom before asking for an easier day.",
 "Practice the kindness you hope to receive.",
 "Let your faith show in how you keep a small promise.",
 "Bring an honest heart to the work in front of you.",
 "Take a breath, say a prayer, then listen.",
 "Let hope shape how you speak when the day feels heavy.",
 "Service can be a quiet way to live what you believe."
 ]
};
const all=Object.entries(lines).flatMap(([topic,values])=>values.map((text,i)=>({topic,text,id:topic+"-"+(i+1)})));
const byId=Object.fromEntries(all.map((quote)=>[quote.id,quote]));
export const getQuote=(id)=>Object.hasOwn(byId,id)?byId[id]:undefined;
export const storageKey=(id)=>"salespilot-quote-preview-v1:"+encodeURIComponent(id);
export const sastDay=(now=new Date(),offset=0)=>new Date(now.getTime()+7200000+offset*86400000).toISOString().slice(0,10);
export const fresh=()=>({enabled:true,topics:{sales:true,life:true,faith:false},days:{},votes:{},saved:{}});
export function parse(raw){
 try{
  const x=JSON.parse(raw),s=fresh();
  if(!x||typeof x!=="object")return s;
  if(typeof x.enabled==="boolean")s.enabled=x.enabled;
  for(const k of Object.keys(s.topics))if(typeof x.topics?.[k]==="boolean")s.topics[k]=x.topics[k];
  for(const [day,d] of Object.entries(x.days||{}))if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&getQuote(d?.id))s.days[day]={id:d.id,offered:d.offered===true};
  for(const group of ["votes","saved"])for(const [id,value] of Object.entries(x[group]||{}))
    if(getQuote(id)&&(group==="votes"?(value===1||value===2||value===-1):value===true))s[group][id]=value;
  return s;
 }catch{return fresh()}
}
export function pick(s,day){
 if(!s.enabled||s.days[day])return s;
 const date=(d)=>Date.parse(d+"T00:00:00Z");
 const history=Object.entries(s.days).filter(([d])=>d<day&&date(day)-date(d)<30*86400000).sort(([a],[b])=>b.localeCompare(a));
 const recent=new Set(history.map(([,d])=>d.id));
 let choices=all.filter(q=>s.topics[q.topic]&&!recent.has(q.id)&&s.votes[q.id]!==-1);
 if(!choices.length)return s;
 const last=history[0]?.[1];
 const lastTopic=getQuote(last?.id)?.topic;
 if(last&&s.votes[last.id]===-1){
  const other=choices.filter(q=>q.topic!==lastTopic);
  if(other.length)choices=other;
 }
 const topics=[...new Set(choices.map(q=>q.topic))];
 const weights=Object.fromEntries(topics.map(k=>[k,0]));
 for(const [id,v] of Object.entries(s.votes)){const k=getQuote(id)?.topic;if(Object.hasOwn(weights,k))weights[k]+=v}
 const ordered=[...topics].sort((a,b)=>weights[b]-weights[a]);
 const top=weights[ordered[0]]>=2?ordered[0]:null;
 const latest=history.map(([,d])=>getQuote(d.id)?.topic);
 const byOldest=(opts)=>[...opts].sort((a,b)=>{
  const rank=(k)=>latest.includes(k)?latest.indexOf(k):Infinity;
  return rank(a)===rank(b)?weights[b]-weights[a]:rank(a)>rank(b)?-1:1;
 })[0];
 const alternates=topics.filter(k=>k!==top);
 const chosen=top&&(!alternates.length||latest.slice(0,2).filter(k=>k===top).length<2)?
  top:byOldest(top&&alternates.length?alternates:topics);
 const pick=choices.find(q=>q.topic===chosen);
 const days=Object.fromEntries(Object.entries(s.days).filter(([d])=>date(day)-date(d)<60*86400000));
 return {...s,days:{...days,[day]:{id:pick.id,offered:false}}};
}
export function markOffered(s,day){
 const current=s.days[day];
 return current&&!current.offered?{...s,days:{...s.days,[day]:{...current,offered:true}}}:s;
}
export function flipSave(s,id){
 const saved={...s.saved};if(saved[id])delete saved[id];else saved[id]=true;
 return {...s,saved};
}
export function setVote(s,id,v){
 const votes={...s.votes};if(v===0)delete votes[id];else votes[id]=v;
 return {...s,votes};
}

export const nextVote=(previous,vote)=>previous===vote?0:vote;
