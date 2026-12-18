import {useEffect,useRef,useState} from "react";
import {assign,fresh,getQuote,flipSave,markOffered,parse,setVote,storageKey,topicNames} from "./quotes.mjs";
import "./quote.css";

const labels=Object.entries(topicNames);
const transient=new Map<string, string>();
function read(key:string){
 try{return parse(localStorage.getItem(key)??transient.get(key))}
 catch{return parse(transient.get(key))}
}
function persist(key:string,value:any){
 const data=JSON.stringify(value);transient.set(key,data);
 try{localStorage.setItem(key,data)}catch{/* Preview still works in memory. */}
}

export default function QuoteOfDay({account,day}:{account:string;day:string}){
 const key=storageKey(account);
 const [state,setState]=useState(()=>assign(read(key),day));
 const [expanded,show]=useState(()=>Boolean(state.enabled&&state.days[day]&&!state.days[day].offered));
 const [notice,notify]=useState("");
 const [prior,undoVote]=useState<{id:string;vote:number}|null>(null);
 const showButton=useRef<HTMLButtonElement>(null);
 const selected=getQuote(state.days[day]?.id);
 const quote=state.enabled&&selected&&state.topics[selected.topic]?selected:null;
 const saved=Object.keys(state.saved).map(getQuote).filter(Boolean);
 const commit=(next:any)=>{setState(next);persist(key,next)};
 useEffect(()=>{
  if(quote&&expanded)commit(markOffered(state,day));
 },[]);
 function close(){
  show(false);
  requestAnimationFrame(()=>showButton.current?.focus({preventScroll:true}));
 }
 function toggleTopic(topic:string,checked:boolean){
  const next=assign({...state,topics:{...state.topics,[topic]:checked}},day);
  commit(expanded?markOffered(next,day):next);
 }
 function reaction(v:number){
  if(!quote)return;
  const previous=state.votes[quote.id]||0,next=previous===v?0:v;
  undoVote({id:quote.id,vote:previous});commit(setVote(state,quote.id,next));
  notify(next===1?"We’ll show more like this on future days.":next===-1?"We’ll show less like this on future days.":"Reaction removed.");
 }
 return <article className="spQuote" aria-label="Quote of the Day" onKeyDown={e=>{if(e.key==="Escape"&&expanded&&quote){e.stopPropagation();close()}}}>
  <div className="spQuoteHead">
   <strong>Quote of the Day</strong>
   {quote&&expanded&&<button type="button" className="spSoft spQuoteClose" aria-label="Close quote for today" onClick={close}>✕</button>}
   {quote&&!expanded&&<button ref={showButton} type="button" className="spSoft" onClick={()=>{show(true);commit(markOffered(state,day))}}>Show quote</button>}
  </div>
  {quote&&expanded&&<div className="spQuoteBody">
    <small className="spQuoteTopic">{topicNames[quote.topic]}</small>
    <blockquote>{quote.text}</blockquote>
    <div className="spQuoteActions" aria-label="Quote reactions" role="group">
     <button type="button" className="spSoft" aria-pressed={!!state.saved[quote.id]} onClick={()=>{const next=flipSave(state,quote.id);commit(next);notify(next.saved[quote.id]?"Quote saved on this device.":"Quote removed from saved.")}}>♡ Save</button>
     <button type="button" className="spSoft" aria-pressed={state.votes[quote.id]===1} onClick={()=>reaction(1)}>👍 More like this</button>
     <button type="button" className="spSoft" aria-pressed={state.votes[quote.id]===-1} onClick={()=>reaction(-1)}>👎 Less like this</button>
    </div>
    <div role="status" className="spQuoteNotice">{notice}</div>
    {prior&&<button type="button" className="spSoft" onClick={()=>{commit(setVote(state,prior.id,prior.vote));undoVote(null);notify("Reaction undone.")}}>Undo reaction</button>}
   </div>}
  {!quote&&<small>{state.enabled?"No quote for today with your current topics.":"Daily quotes are off."}</small>}
  <details className="spQuoteSettings">
   <summary>Quote settings &amp; saved quotes</summary>
   <p><small>Settings and reactions stay in this browser.</small></p>
   <label><input type="checkbox" checked={state.enabled} onChange={e=>{commit(assign({...state,enabled:e.target.checked},day));show(false);notify("")}}/> Show daily quotes</label>
   {labels.map(([k,label])=><label key={k}><input type="checkbox" checked={!!state.topics[k]} onChange={e=>toggleTopic(k,e.target.checked)}/> {label}</label>)}
   <h3>Saved quotes</h3>
   {!saved.length&&<p><small>No saved quotes yet.</small></p>}
   {saved.map(q=><div className="spQuoteSaved" key={q.id}><p>{q.text}</p><button type="button" className="spSoft" aria-label={`Remove saved quote: ${q.text}`} onClick={()=>commit(flipSave(state,q.id))}>Remove</button></div>)}
   <button type="button" className="spSoft" onClick={()=>{commit(markOffered(assign(fresh(),day),day));show(false);undoVote(null);notify("")}}>Reset quote preferences and saved quotes</button>
  </details>
 </article>
}
