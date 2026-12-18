"use client";
import { useEffect, useRef, useState } from "react";
import { Heart, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { chooseQuote, markShown, reactTo, readQuotes, todayFor, type Quote, type Reaction } from "@/lib/daily-quote";

type Pref = { enabled: boolean; faith: boolean; sound: boolean };
const defaults: Pref = { enabled:true, faith:false, sound:false };
const ephemeral = new Map<string,string>();
function get(key:string) { try { return localStorage.getItem(key) ?? ephemeral.get(key) ?? null; } catch { return ephemeral.get(key) ?? null; } }
function put(key:string,val:unknown) {
  const encoded=JSON.stringify(val);
  try { localStorage.setItem(key,encoded); }
  catch { if (ephemeral.size>50) ephemeral.clear(); ephemeral.set(key,encoded); }
}
function prefsFor(key:string):Pref {
  try {
    const obj=JSON.parse(get(key) || "null");
    return obj ? {enabled:obj.enabled!==false,faith:obj.faith===true,sound:obj.sound===true}:defaults;
  } catch { return defaults; }
}
async function playQuietChime() {
  if (!window.AudioContext || !navigator.userActivation?.hasBeenActive) return;
  let audio:AudioContext|undefined;
  try {
    audio=new AudioContext();
    if (audio.state==="suspended") {
      // Avoid creating audio nodes when a browser won't grant playback.
      await Promise.race([audio.resume(),new Promise<void>(resolve=>setTimeout(resolve,350))]);
    }
    if (audio.state!=="running") { void audio.close(); return; }
    const tone=audio.createOscillator(), volume=audio.createGain(), at=audio.currentTime;
    tone.type="sine"; tone.frequency.value=587;
    volume.gain.setValueAtTime(.0001,at);
    volume.gain.exponentialRampToValueAtTime(.045,at+.025);
    volume.gain.exponentialRampToValueAtTime(.0001,at+.18);
    tone.onended=()=>{ void audio?.close().catch(()=>{}); };
    tone.connect(volume);volume.connect(audio.destination);tone.start(at);tone.stop(at+.2);
  } catch { void audio?.close().catch(()=>{}); }
}

export default function DailyQuote({user,show}:{user:string;show:boolean}) {
  const key="salespilot:daily-quote:v1:"+user, prefKey=key+":settings";
  const [pref,setPref]=useState<Pref>(defaults);
  const [ready,setReady]=useState(false);
  const [quote,setQuote]=useState<Quote|null>(null);
  const [reaction,setReaction]=useState<Reaction|null>(null);
  const [closing,setClosing]=useState(false);
  const box=useRef<HTMLElement>(null);
  const timers=useRef<ReturnType<typeof setTimeout>[]>([]);
  const saved=useRef(false);
  useEffect(()=>{ setPref(prefsFor(prefKey));setReady(true); },[prefKey]);
  useEffect(()=>()=>{ timers.current.forEach(clearTimeout); },[]);
  useEffect(()=>{
    if (!ready || !show || !pref.enabled) return;
    function maybeShow() {
      if (document.visibilityState!=="visible") return;
      const state=readQuotes(get(key)), day=todayFor(), next=chooseQuote(state,day,pref.faith);
      if (!next) return;
      put(key,markShown(state,day,next));
      saved.current=false;
      setReaction(null);setClosing(false);setQuote(next);
      if (pref.sound) void playQuietChime();
    }
    let timer=setTimeout(maybeShow,1800);
    const onVisible=()=>{
      clearTimeout(timer);
      if (document.visibilityState==="visible") timer=setTimeout(maybeShow,1800);
    };
    document.addEventListener("visibilitychange",onVisible);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",onVisible);};
  },[ready,show,pref.enabled,pref.faith,pref.sound,key]);
  function update(name:keyof Pref,value:boolean) {
    const next={...pref,[name]:value};
    put(prefKey,next);setPref(next);
    if ((name==="enabled"&&!value)||(name==="faith"&&!value&&quote?.topic==="faith")) setQuote(null);
    if (name==="sound"&&value) void playQuietChime();
  }
  function close() {
    if (box.current?.contains(document.activeElement))
      document.getElementById("salespilot-pilot-title")?.focus({preventScroll:true});
    setQuote(null);
  }
  function react(kind:Reaction) {
    if (!quote||saved.current) return;
    saved.current=true;
    put(key,reactTo(readQuotes(get(key)),quote,kind));
    setReaction(kind);
    timers.current.push(setTimeout(()=>setClosing(true),540),setTimeout(close,830));
  }

  if (!ready || !show) return null;
  return <>
    <details className="spQuotePrefs">
      <summary>Daily quote settings</summary>
      <label><input type="checkbox" checked={pref.enabled} onChange={e=>update("enabled",e.target.checked)} /> Show a daily quote</label>
      <label><input type="checkbox" checked={pref.faith} onChange={e=>update("faith",e.target.checked)} /> Include faith quotes</label>
      <label><input type="checkbox" checked={pref.sound} onChange={e=>update("sound",e.target.checked)} /> Play a soft chime when the browser allows it</label>
      <small>These settings and reactions stay on this browser for your account.</small>
    </details>
    {quote && pref.enabled && <aside ref={box} className={`spDailyQuote${closing?" spQuoteClosing":""}`}
      aria-label="Quote of the day" onKeyDown={e=>{if (e.key==="Escape") close();}}>
      <div className="spLine">
        <strong>Quote of the day</strong>
        <button type="button" className="spSoft" onClick={close} aria-label="Dismiss quote"><X size={18}/></button>
      </div>
      <p className="spQuoteWords">{quote.line}</p>
      <p className="spQuoteAction">{quote.action}</p>
      <div className="spQuoteButtons">
        <button type="button" className={reaction==="love"?"spQuoteLoved":"spSoft"} aria-pressed={reaction==="love"} aria-disabled={!!reaction} onClick={()=>react("love")}><Heart size={17} fill={reaction==="love"?"currentColor":"none"}/> Love</button>
        <button type="button" className="spSoft" aria-pressed={reaction==="like"} aria-disabled={!!reaction} onClick={()=>react("like")}><ThumbsUp size={17}/> Like</button>
        <button type="button" className="spSoft" aria-pressed={reaction==="dislike"} aria-disabled={!!reaction} onClick={()=>react("dislike")}><ThumbsDown size={17}/> Dislike</button>
      </div>
      <small role="status">{reaction==="love"?"Loved.":reaction==="like"?"Liked.":reaction==="dislike"?"Got it. We’ll try something different.":""}</small>
    </aside>}
  </>;
}
