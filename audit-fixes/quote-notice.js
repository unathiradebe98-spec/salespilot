import {fresh,getQuote,markOffered,parse,pick,sastDay,setVote,topicNames} from "./notice-rules.mjs";
const DELAY=3000, CONFIRM_MS=470, EXIT_MS=350;
const feedback={
  2:{sign:"♥",label:"Loved",announcement:"Love saved."},
  1:{sign:"✓",label:"Liked",announcement:"Like saved."},
  "-1":{sign:"✓",label:"Noted",announcement:"Dislike saved."}
};
const key="salespilot.original-preview.quote-notice.v1";
const muteKey=key+".muted";
let s=fresh(),muted=false,timer=null,panel=null,shownDay=null,audio;
try{s=parse(localStorage.getItem(key));muted=localStorage.getItem(muteKey)==="1"}catch{}
function persist(next){s=next;try{localStorage.setItem(key,JSON.stringify(s))}catch{}}
const app=document.querySelector("#app");
const baseDialog=document.querySelector("dialog");
const reactionStatus=document.createElement("div");
reactionStatus.className="spDailySR";
reactionStatus.setAttribute("role","status");
reactionStatus.setAttribute("aria-atomic","true");
document.body.append(reactionStatus);
function home(){return (location.hash==="#home"||!location.hash)&&Boolean(app?.querySelector(".hero"))&&document.visibilityState==="visible"}
function underQuote(){
 const focus=document.activeElement;
 if(!focus||!app?.contains(focus))return false;
 const f=focus.getBoundingClientRect();
 if(f.width===0||f.height===0||f.bottom<=0)return false;
 const r=panel?.getBoundingClientRect()||{
   top:0,bottom:window.innerHeight*.53,left:Math.max(0,(window.innerWidth-580)/2),right:Math.min(window.innerWidth,(window.innerWidth+580)/2)
 };
 return f.top<r.bottom&&f.bottom>r.top&&f.left<r.right&&f.right>r.left;
}
function eligible(day){
 return home()&&!baseDialog?.open&&!underQuote()&&(panel?.dataset.day!==day)&&!(shownDay===day||s.days[day]?.offered);
}
function arm(e){
 if(!e.isTrusted||muted||e.key==="Escape")return;
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 try{audio??=new Audio();if(audio.state==="suspended")audio.resume().catch(()=>{})}catch{}
}
window.addEventListener("pointerdown",arm,{capture:true,passive:true});
window.addEventListener("keydown",arm,true);
function chime(){
 if(muted||audio?.state!=="running")return;
 try{
 const start=audio.currentTime;
 for(const [i,frequency] of [659.25,880].entries()){
  const tone=audio.createOscillator(),volume=audio.createGain(),at=start+i*.10;
  tone.type="sine";tone.frequency.value=frequency;volume.gain.setValueAtTime(.0001,at);
  volume.gain.exponentialRampToValueAtTime(.08,at+.025);volume.gain.exponentialRampToValueAtTime(.0001,at+.21);
  tone.connect(volume);volume.connect(audio.destination);tone.start(at);tone.stop(at+.22);
  tone.onended=()=>{tone.disconnect();volume.disconnect()};
 }
 }catch{}
}
function remove(){panel?.remove();panel=null}
function appear(day){
 const next=pick(s,day), quote=getQuote(next.days[day]?.id);
 if(!quote)return;
 persist(markOffered(next,day));shownDay=day;
 panel=document.createElement("section");
 panel.className="spDailyNotice";panel.dataset.day=day;panel.setAttribute("aria-label","Quote of the Day");
 panel.innerHTML='<header class="spDailyHead"><div><span class="spDailyKicker">SALESPILOT</span><h2>Quote of the Day</h2></div><button type="button" class="spDailyDismiss" aria-label="Close quote">✕</button></header><div class="spDailyMessage" role="status"><small></small><blockquote></blockquote></div><div class="spDailyActions" role="group" aria-label="Quote feedback"><button type="button" data-vote="2">♡ Love</button><button type="button" data-vote="1">👍 Like</button><button type="button" data-vote="-1">👎 Dislike</button></div><details class="spDailySettings"><summary>Quote settings</summary><label><input type="checkbox" name="quote-sound"> Chime</label><label><input type="checkbox" name="quote-faith"> Faith &amp; God quotes</label></details>';
 const find=(sel)=>panel.querySelector(sel);
 find("small").textContent=topicNames[quote.topic];find("blockquote").textContent=quote.text;
 const dismiss=()=>{
  const wasInside=panel?.contains(document.activeElement);remove();
  if(wasInside)app?.querySelector(".bar button")?.focus({preventScroll:true});
 };
 find(".spDailyDismiss").addEventListener("click",dismiss);
 const card=panel;
 const actions=[...card.querySelectorAll("[data-vote]")];
 let confirmed=false;
 for(const button of actions)button.addEventListener("click",()=>{
  if(confirmed||panel!==card)return;
  confirmed=true;
  const vote=+button.dataset.vote;
  persist(setVote(s,quote.id,vote));
  const result=feedback[vote];
  for(const action of actions){action.setAttribute("aria-disabled","true");action.setAttribute("aria-pressed",String(action===button))}
  const mark=document.createElement("span");
  mark.className="spDailyReactionMark";
  mark.setAttribute("aria-hidden","true");
  mark.textContent=result.sign;
  button.replaceChildren(mark,document.createTextNode(" "+result.label));
  reactionStatus.textContent=result.announcement;
  setTimeout(()=>{
   if(panel!==card)return;
   if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){dismiss();return}
   card.classList.add("spDailyLeaving");
   setTimeout(()=>{if(panel===card)dismiss()},EXIT_MS);
  },CONFIRM_MS);
 });
 const sound=find("[name=quote-sound]");sound.checked=!muted;
 sound.addEventListener("change",()=>{muted=!sound.checked;try{localStorage.setItem(muteKey,muted?"1":"0")}catch{}});
 const faith=find("[name=quote-faith]");faith.checked=s.topics.faith;
 faith.addEventListener("change",()=>persist({...s,topics:{...s.topics,faith:faith.checked}}));
 document.body.append(panel);chime();
}
function sync(){
 const day=sastDay();
 if(panel&&(!home()||baseDialog?.open||panel.dataset.day!==day||underQuote()))remove();
 if(!eligible(day)){if(timer!==null)clearTimeout(timer);timer=null;return}
 if(timer!==null)return;
 timer=setTimeout(()=>{timer=null;const today=sastDay();if(eligible(today))appear(today)},DELAY);
}
window.addEventListener("keydown",e=>{if(e.key==="Escape"&&panel&&!baseDialog?.open)panel.querySelector(".spDailyDismiss").click()});
window.addEventListener("hashchange",sync);
document.addEventListener("visibilitychange",sync);
window.addEventListener("focus",sync);
document.addEventListener("focusin",sync);
document.addEventListener("focusout",()=>queueMicrotask(sync));
window.addEventListener("storage",e=>{if(e.key===key&&e.newValue){s=parse(e.newValue);sync()}});
const observer=new MutationObserver(sync);
if(app)observer.observe(app,{childList:true});
if(baseDialog)observer.observe(baseDialog,{attributes:true,attributeFilter:["open"]});
setInterval(sync,30000);sync();
