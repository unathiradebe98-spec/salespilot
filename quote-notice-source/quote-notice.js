import {fresh,getQuote,markOffered,nextVote,parse,pick,sastDay,setVote,topicNames} from "./notice-rules.mjs";
const DELAY=3000;
const key="salespilot.original-preview.quote-notice.v1";
const muteKey=key+".muted";
let s=fresh(),muted=false,timer=null,panel=null,shownDay=null,audio;
try{s=parse(localStorage.getItem(key));muted=localStorage.getItem(muteKey)==="1"}catch{}
function persist(next){s=next;try{localStorage.setItem(key,JSON.stringify(s))}catch{}}
const app=document.querySelector("#app");
const baseDialog=document.querySelector("dialog");
function home(){return (location.hash==="#home"||!location.hash)&&Boolean(app?.querySelector(".hero"))&&document.visibilityState==="visible"}
function eligible(day){
 return home()&&!baseDialog?.open&&(panel?.dataset.day!==day)&&!(shownDay===day||s.days[day]?.offered);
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
 panel.innerHTML='<header class="spDailyHead"><div><span class="spDailyKicker">SALESPILOT</span><h2>Quote of the Day</h2></div><button type="button" class="spDailyDismiss" aria-label="Close quote">✕</button></header><div class="spDailyMessage" role="status"><small></small><blockquote></blockquote></div><div class="spDailyActions" role="group" aria-label="Quote feedback"><button type="button" data-vote="2">♡ Love</button><button type="button" data-vote="1">👍 Like</button><button type="button" data-vote="-1">👎 Dislike</button></div><p class="spDailyReply" role="status"></p><details class="spDailySettings"><summary>Quote settings</summary><label><input type="checkbox" name="quote-sound"> Chime</label><label><input type="checkbox" name="quote-faith"> Faith &amp; God quotes</label></details>';
 const find=(sel)=>panel.querySelector(sel);
 find("small").textContent=topicNames[quote.topic];find("blockquote").textContent=quote.text;
 const close=find(".spDailyDismiss"),reply=find(".spDailyReply");
 close.addEventListener("click",()=>{const wasInside=panel?.contains(document.activeElement);remove();if(wasInside)app?.querySelector(".bar button")?.focus({preventScroll:true})});
 const votes=[...panel.querySelectorAll("[data-vote]")];
 function draw(){for(const button of votes)button.setAttribute("aria-pressed",String(s.votes[quote.id]===+button.dataset.vote))}
 draw();
 for(const button of votes)button.addEventListener("click",()=>{
  const v=nextVote(s.votes[quote.id]||0,+button.dataset.vote);
  persist(setVote(s,quote.id,v));draw();
  reply.textContent=v===2?"Loved. We’ll show more quotes like this.":v===1?"Liked. We’ll show more of this topic.":v===-1?"We won’t repeat this quote. Next time we’ll try a different topic.":"Reaction removed.";
 });
 const sound=find("[name=quote-sound]");sound.checked=!muted;
 sound.addEventListener("change",()=>{muted=!sound.checked;try{localStorage.setItem(muteKey,muted?"1":"0")}catch{}});
 const faith=find("[name=quote-faith]");faith.checked=s.topics.faith;
 faith.addEventListener("change",()=>persist({...s,topics:{...s.topics,faith:faith.checked}}));
 document.body.append(panel);chime();
}
function sync(){
 const day=sastDay();
 if(panel&&(!home()||baseDialog?.open||panel.dataset.day!==day))remove();
 if(!eligible(day)){if(timer!==null)clearTimeout(timer);timer=null;return}
 if(timer!==null)return;
 timer=setTimeout(()=>{timer=null;const today=sastDay();if(eligible(today))appear(today)},DELAY);
}
window.addEventListener("keydown",e=>{if(e.key==="Escape"&&panel&&!baseDialog?.open)panel.querySelector(".spDailyDismiss").click()});
window.addEventListener("hashchange",sync);
document.addEventListener("visibilitychange",sync);
window.addEventListener("focus",sync);
window.addEventListener("storage",e=>{if(e.key===key&&e.newValue){s=parse(e.newValue);sync()}});
const observer=new MutationObserver(sync);
if(app)observer.observe(app,{childList:true});
if(baseDialog)observer.observe(baseDialog,{attributes:true,attributeFilter:["open"]});
setInterval(sync,30000);sync();
