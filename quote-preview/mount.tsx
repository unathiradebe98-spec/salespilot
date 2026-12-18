import {useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import Pilot from "../app/dashboard/pilot/quote-fixture";
import {sastDay} from "./quotes.mjs";
const space={id:"quote-preview",name:"Sample workspace",role:"consultant"};
function Fixture(){
 const [offset,setOffset]=useState(0),[day,setDay]=useState(()=>sastDay());
 useEffect(()=>{
   const refresh=()=>setDay(sastDay(new Date(),offset));
   refresh();
   const timer=setInterval(refresh,30000);
   document.addEventListener("visibilitychange",refresh);
   return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[offset]);
 return <>
  <aside className="preview-label"><strong>SalesPilot preview</strong> · Fictional data only. <button type="button" onClick={()=>setOffset(offset+1)}>Try tomorrow</button> {offset>0&&<button type="button" onClick={()=>setOffset(0)}>Back to today</button>} <small>{day} SAST</small></aside>
  <Pilot user="quote-review-sample" space={space} spaces={[space]} quoteDay={day}/>
 </>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
