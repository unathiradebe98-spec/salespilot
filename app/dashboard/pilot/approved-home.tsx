"use client";

import type { ReactNode } from "react";
import { Bell, CalendarCheck, CalendarDays, ChartNoAxesColumn, ChevronRight, Heart,
  House, Mic, Package, Plus, RefreshCw, Settings, Target, UserRound, UserRoundPlus, Users } from "lucide-react";
import { dueToday, dayForHome, visitProgress } from "./approved-home-model";
import "./approved-source.css";
import DataSaver from "./data-saver";
import "./approved-home.css";

function Brand() {
  // Original chart mark and wordmark from public/preview/app.js.
  return <div className="brand" aria-label="SalesPilot">
    <svg width="36" height="36" viewBox="0 0 36 36" fill="#35ebcc" aria-hidden="true">
      <rect x="2" y="23" width="7" height="12" rx="2"/><rect x="13" y="17" width="7" height="18" rx="2"/>
      <rect x="24" y="11" width="7" height="24" rx="2"/>
      <path d="M3 18L12 9L18 12L30 2M23 2H30V8" fill="none" stroke="#35ebcc" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg><span>Sales<i>Pilot</i></span>
  </div>;
}
const items = [
  [0,"Home",House],[1,"Customers",Users],[4,"Follow-ups",CalendarCheck],[3,"Products",Package],
  [5,"Performance",ChartNoAxesColumn],[2,"Customer wishlist",Heart],[6,"Profile",UserRound],
] as const;

export function ApprovedFrame({active,title,go,quick,children,actions,busy,refresh}:{
  busy:boolean; refresh:()=>void; active:number|null; title:string; go:(tab:number)=>void; children:ReactNode;
  quick: {label:string;onClick:()=>void}[]; actions:ReactNode;
}) {
  const link = (key:number, label:string, Icon:typeof House) =>
    <button key={key} type="button" disabled={busy} className={active===key?"on":""}
      aria-current={active===key?"page":undefined} onClick={()=>go(key)}><Icon size={22} aria-hidden="true"/>{label}</button>;
  return <div className="spApproved">
    <aside className="approved-sidebar desktop">
      <Brand />
      <nav className="links" aria-label="Desktop navigation">{items.map(([key,label,Icon])=>link(key,label,Icon))}</nav>
      <div className="account">{actions}</div>
    </aside>
    <main className="approved-main">
      <header className="bar">
        <div className="mobile">{active===0?<Brand/>:<strong className="approved-bar-title">{title}</strong>}</div>
        <div className="desktop">{title}</div>
        <div className="flex"><button disabled={busy} className="circle" aria-label="Refresh" onClick={refresh}><RefreshCw size={21}/></button><button disabled={busy} className="circle" aria-label="Open promotion alerts" onClick={()=>go(2)}><Bell size={25}/></button></div>
      </header>
      <div className="wrap">{children}</div>
    </main>
    <nav className="nav" aria-label="Mobile navigation">
      {link(0,"Home",House)}{link(1,"Customers",Users)}
      <details className="approved-quick">
        <summary className="plus" aria-label="Quick actions"><Plus size={30}/></summary>
        <div className="panel">{quick.map(action=><button className="item" disabled={busy} key={action.label} onClick={e=>{
          e.currentTarget.closest("details")!.open=false;action.onClick();
        }}>{action.label}</button>)}</div>
      </details>
      {link(5,"Performance",ChartNoAxesColumn)}{link(6,"Profile",UserRound)}
    </nav>
  </div>;
}
type SmallTask = { id:string; title:string; due_at:string; lead_id:string };
export function ApprovedHome({ alias,visits,goal,customers,tasks,personName,logs,queueReady,queueOpen,navigate,newCustomer,record,newRequest,editGoal,board }:{
  alias:string; visits:number; goal:number; customers:number; tasks:SmallTask[];
  personName:(id:string)=>string; logs:{id:string;kind:string;lead_id:string;note:string;created_at:string}[]; queueReady:number; queueOpen:number; navigate:(tab:number)=>void;
  newCustomer:()=>void; record:()=>void; newRequest:()=>void; editGoal:()=>void;
  board:{handle:string;weekly:number;xp:number}[];
}) {
  const day=dayForHome(), today=dueToday(tasks,day), progress=visitProgress(visits,goal);
  const emptyWork = tasks.length === 300;
  const overdue=tasks.filter(t=>Date.parse(t.due_at)<Date.now());
  const metric=(label:string,value:number,Icon:typeof House,action:()=>void)=>(
    <button type="button" className="card metric flex" onClick={action}>
      <span className="ic"><Icon size={23}/></span><span>{label}<strong>{value}</strong></span>
    </button>
  );
  return <>
    <div className="flex hero between"><div className="grow">
      <h1 id="salespilot-pilot-title" tabIndex={-1}>Hello,<br className="mobile"/> {alias||"Salesperson"}!</h1>
      <p>Let’s make today count.</p>
    </div></div>
    <div className="columns">
      <div className="stack">
        <button type="button" className="card progress" onClick={editGoal} aria-label="Edit daily visit goal">
          <div className="flex"><Target size={28} color="#ec3852"/><h3>Your Daily Progress</h3></div>
          <div className="flex between"><b className="big">{progress.visits} / {progress.goal}</b><span className="tag">{progress.percent}%</span></div>
          <div className="track"><div style={{width:progress.percent+"%"}} /></div>
          <small>Visits recorded today · South African time</small>
        </button>
        <button className="btn soft" onClick={()=>navigate(4)}><CalendarCheck size={20}/> {overdue.length} overdue{emptyWork?" (loaded)":""} · View follow-ups</button>
        <div className="two">
          {metric(emptyWork?"Loaded due today":"Follow-ups Today",today.length,CalendarDays,()=>navigate(4))}
          {metric("Total Customers",customers,Users,()=>navigate(1))}
        </div>
        <button className="btn action orange" onClick={newCustomer}><UserRoundPlus size={33}/><span>Add Customer<small>Record a new customer</small></span></button>
        <button className="btn action" onClick={record}><Mic size={33}/><span>Record Interaction<small>Write a private note</small></span></button>
        <button className="btn soft" onClick={newRequest}><Heart size={22}/> Add promotion request</button>
        <div className="section"><h2>Explore</h2></div>
        <div className="panel"><button className="item" onClick={()=>navigate(3)}><span className="ic"><Package size={23}/></span><span className="grow">Products<small>Catalogue &amp; price alerts</small></span><ChevronRight size={18}/></button>
          <a className="item" href="/preview/index.html#academy"><span className="grow">SalesPilot Academy<small>Sample lessons · paid add-on planned</small></span><ChevronRight size={18}/></a>
          <a className="item" href="/preview/index.html#talent"><span className="grow">Talent Network<small>Sample walkthrough · recruiting not active</small></span><ChevronRight size={18}/></a></div>
      </div>
      <div className="stack">
        <div className="panel">
          <button className="item" onClick={()=>navigate(2)}><span className="ic green"><Bell size={23}/></span>
          <span className="grow">Promotion alerts<small>{queueReady} ready · {queueOpen} open{queueOpen===1000?" shown":""}</small></span><span className="tag green">Review</span></button>
        </div>
        <div className="section"><h2>Today’s follow-ups</h2><button className="link" onClick={()=>navigate(4)}>View all</button></div>
        <div className="panel">{today.length ? today.slice(0,3).map(t=><button key={t.id} className="item" onClick={()=>navigate(4)}>
          <span className="ic"><CalendarCheck size={23}/></span><span className="grow">{personName(t.lead_id)}<small>{t.title}</small></span>
          <span className="tag">{new Date(t.due_at).toLocaleTimeString("en-ZA",{timeZone:"Africa/Johannesburg",hour:"2-digit",minute:"2-digit"})}</span>
        </button>):<p className="empty">No follow-ups due today{emptyWork?" among the loaded tasks":""}.</p>}</div>
        <div className="section"><h2>Global leaderboard</h2><button className="link" onClick={()=>navigate(5)}>View all</button></div>
        <div className="panel">{board.length ? board.slice(0,3).map((b,i)=><div className="item" key={b.handle}>
          <span className="rank">{i+1}</span><span className="grow">{b.handle}<small>{b.weekly} sales this week</small></span><span className="tag">{b.xp} XP</span>
        </div>):<p className="empty">No opted-in sellers on the leaderboard yet.</p>}</div>
        <div className="section"><h2>Recent team activity</h2></div>
        <div className="panel">{logs.slice(0,10).map(l=><div className="item" key={l.id}><span className="grow">{l.kind} · {personName(l.lead_id)}<small>{l.note}</small></span></div>)}{!logs.length&&<p className="empty">No activity recorded yet.</p>}</div>
      </div>
    </div>
  </>;
}

export function ApprovedSecondary({profile,alias,listed,visits,board,settings,actions}:{
  profile:boolean;alias:string;listed:boolean;visits:number;board:{handle:string;weekly:number;xp:number}[];
  settings:()=>void;actions:ReactNode;
}) {
  return <div className="stack">
    {profile ? <div className="card stack"><UserRound size={26} aria-hidden="true"/><h2>{alias||"My profile"}</h2>
      <p>{listed?"Listed on the leaderboard":"Private on the leaderboard"}</p>{actions}</div> :
      <div className="card stack"><h2>My visits today</h2><strong>{visits}</strong>
      <h2>Global leaderboard</h2>{board.slice(0,8).map(b=><div key={b.handle}>{b.handle} · {b.weekly} sales this week</div>)}</div>}
    {profile && <DataSaver />}
    {profile && <a className="btn soft" href="/pilot-privacy">Pilot guide, privacy and terms</a>}
    <button className="btn soft" onClick={settings}><Settings size={19}/> Leaderboard settings</button>
  </div>;
}
