const topics = ["life","sales","marketing","faith"] as const;
type Topic = typeof topics[number];
export type Quote = { id:string; topic:Topic; line:string; action:string };
export type Reaction = "love" | "like" | "dislike";
export const QUOTES: Quote[] = [
  {id:"l1",topic:"life",line:"A hard day can be real without being the whole story.",action:"Choose one small thing you can finish today."},
  {id:"l2",topic:"life",line:"Resting is not giving up. It’s how you make room to begin again.",action:"Take a proper pause before your next task."},
  {id:"l3",topic:"life",line:"You don’t need a perfect plan to take one good step.",action:"Give the next step ten minutes, not the whole day."},
  {id:"l4",topic:"life",line:"One quiet step forward still counts when nobody sees it.",action:"Name one thing you handled well yesterday."},
  {id:"l5",topic:"life",line:"You’re allowed to ask for help before you run out of strength.",action:"Think of one person you could talk to today."},
  {id:"s1",topic:"sales",line:"A good sale starts with making one choice easier for someone.",action:"Ask what matters most before you recommend a product."},
  {id:"s2",topic:"sales",line:"The right fit builds more trust than the biggest sale.",action:"Show the option you’d honestly choose in their place."},
  {id:"s3",topic:"sales",line:"A ‘not today’ isn’t a verdict on how well you did.",action:"Write down what you learned, then give the next customer a fresh start."},
  {id:"s4",topic:"sales",line:"Trust grows when your follow-through matches your promise.",action:"Finish one follow-up you already agreed to."},
  {id:"s5",topic:"sales",line:"A customer who feels heard can make a better decision.",action:"Repeat their main concern back before suggesting an answer."},
  {id:"m1",topic:"marketing",line:"Clarity earns more attention than shouting louder.",action:"Describe what you sell in one sentence a customer would use."},
  {id:"m2",topic:"marketing",line:"A question you hear twice might be the most useful thing you can explain.",action:"Answer one common customer question in plain language."},
  {id:"m3",topic:"marketing",line:"Make it easier for people to see where the product fits into their life.",action:"Show one honest before-and-after example using your own material."},
  {id:"m4",topic:"marketing",line:"Being remembered for one useful thing beats being noticed for five vague ones.",action:"Pick the most useful fact to lead with today."},
  {id:"m5",topic:"marketing",line:"You can learn more from one real conversation than a week of guessing.",action:"Ask what almost stopped someone from choosing an option."},
  {id:"f1",topic:"faith",line:"God’s care for you isn’t measured by what you sold today.",action:"Take a quiet moment to pray for patience with yourself and others."},
  {id:"f2",topic:"faith",line:"Faith can make room for courage and uncertainty at the same time.",action:"Ask God for wisdom for the next choice, not certainty about the whole day."},
  {id:"f3",topic:"faith",line:"You can serve someone well in a moment nobody else notices.",action:"Do one kind thing today without needing credit for it."},
];
const ids = new Set(QUOTES.map(q=>q.id));

export type QuoteState = {
  day:string; recent:string[]; disliked:string[]; weights:Partial<Record<Topic,number>>;
  lastDislike:Topic | null; lastReacted:string;
};
export const emptyQuotes = ():QuoteState => ({day:"",recent:[],disliked:[],weights:{},lastDislike:null,lastReacted:""});
export const todayFor = (date = new Date()) =>
  [String(date.getFullYear()), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
export function readQuotes(raw:string|null):QuoteState {
  try {
    const s = JSON.parse(raw || "null");
    if (!s || typeof s !== "object") return emptyQuotes();
    const list = (x:unknown,max:number) => Array.isArray(x) ? x.filter((v):v is string=>typeof v === "string" && ids.has(v)).slice(0,max):[];
    const weights:QuoteState["weights"]={};
    for (const t of topics) {
      const val = s.weights?.[t];
      if (Number.isInteger(val) && val > 0) weights[t] = Math.min(6,val);
    }
    return {day:typeof s.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.day)?s.day:"",
      recent:list(s.recent,5),disliked:list(s.disliked,QUOTES.length),weights,
      lastDislike:topics.includes(s.lastDislike)?s.lastDislike:null,
      lastReacted:ids.has(s.lastReacted)?s.lastReacted:""};
  } catch { return emptyQuotes(); }
}
export function chooseQuote(s:QuoteState,day:string,faith:boolean,random=Math.random):Quote|null {
  if (s.day===day) return null;
  const all=QUOTES.filter(q=>(faith || q.topic!=="faith")&&!s.disliked.includes(q.id));
  let options=all.filter(q=>!s.recent.includes(q.id));
  if (!options.length) options=all;
  const different=options.filter(q=>q.topic!==s.lastDislike);
  if (different.length) options=different;
  const best = Math.max(0,...topics.filter(t=>faith||t!=="faith").map(t=>s.weights[t]||0));
  const preferred=best ? options.filter(q=>s.weights[q.topic]===best) : [];
  if (!options.length) return null;
  if (preferred.length && random()<.8) options=preferred;
  return options[Math.floor(random()*options.length)] ?? options[0];
}
export function markShown(s:QuoteState,day:string,q:Quote):QuoteState {
  return {...s,day,recent:[q.id,...s.recent.filter(id=>id!==q.id)].slice(0,5),lastDislike:null,lastReacted:""};
}
export function reactTo(s:QuoteState,q:Quote,kind:Reaction):QuoteState {
  if (s.lastReacted===q.id) return s;
  if (kind==="dislike") return {...s,lastReacted:q.id,lastDislike:q.topic,disliked:[...new Set([q.id,...s.disliked])]};
  return {...s,lastReacted:q.id,weights:{...s.weights,[q.topic]:Math.min(6,(s.weights[q.topic]||0)+(kind==="love"?2:1))}};
}
