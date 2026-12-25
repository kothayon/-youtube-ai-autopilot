import { useEffect, useState } from "react";
import { Activity, Bot, Clapperboard, Clock3, Film, Gauge, Image, LayoutDashboard, Link2, ListVideo, Search, Settings, ShieldCheck, Sparkles, UploadCloud, Youtube, BarChart3, CircleDot } from "lucide-react";
import { supabase, supabaseConfigured } from "./lib/supabase";

const agents = [
  ["Research","Find topics and authorized source assets",Search],
  ["Script","Create hooks, scripts and scene plans",Sparkles],
  ["Video","Produce Shorts and long-form videos",Clapperboard],
  ["Thumbnail","Prepare channel-matched thumbnails",Image],
  ["SEO","Titles, descriptions and tags",Gauge],
  ["Publishing","Schedule approved uploads",UploadCloud],
  ["Analytics","Measure results and improve workflows",BarChart3]
];
const nav = [["Overview",LayoutDashboard],["Channels",Youtube],["Video Library",Film],["Production Queue",ListVideo],["Publishing",Clock3],["Analytics",Activity],["Agent Settings",Settings]];

export default function App() {
  const [active,setActive] = useState("Overview");
  const [connection,setConnection] = useState(supabaseConfigured ? "Checking…" : "Not configured");
  useEffect(()=>{ let alive=true; (async()=>{ if(!supabase)return; const {error}=await supabase.auth.getSession(); if(alive)setConnection(error?"Connection error":"Connected"); })(); return ()=>{alive=false}; },[]);
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-icon"><Bot size={22}/></div><div><b>YT AUTOPILOT</b><small>AI WORKSPACE</small></div></div><div className="workspace-label">WORKSPACE</div>
      <nav>{nav.map(([label,Icon])=><button key={label} className={active===label?"nav-item selected":"nav-item"} onClick={()=>setActive(label)}><Icon size={18}/><span>{label}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="secure"><ShieldCheck size={17}/><span>Private by default</span></div><small>v0.1.0 · Foundation</small></div>
    </aside>
    <main className="main"><header className="topbar"><div className="crumb">Workspace <span>/</span> {active}</div><div className="top-right"><span className="status"><i className={connection==="Connected"?"green-dot":"amber-dot"}/>{connection}</span><div className="avatar">M</div></div></header>
      <section className="content"><div className="welcome"><div><div className="eyebrow"><CircleDot size={13}/> MULTI-AGENT CONTROL CENTER</div><h1>{active==="Overview"?"Your content command center":active}</h1><p>Coordinate your YouTube production workflow from research to performance insights.</p></div><div className="date-chip">SHORTS + LONG-FORM</div></div>
        <div className="notice"><ShieldCheck size={19}/><div><b>Safe publishing is enabled</b><span>New videos should stay private until you review and approve them. Only use content you own or are authorized to publish.</span></div></div>
        <div className="section-heading"><div><h2>Production overview</h2><p>Live data will appear as workflows are connected.</p></div><span className="live-label"><i/> SYSTEM READY FOR SETUP</span></div>
        <div className="stats-grid"><Stat icon={Film} label="Video assets" note="Waiting for channel connection"/><Stat icon={Clock3} label="Scheduled" note="No publishing jobs yet"/><Stat icon={Activity} label="Published" note="Analytics not connected"/><Stat icon={Gauge} label="Avg. performance" note="Needs channel data"/></div>
        <div className="section-heading agent-heading"><div><h2>AI agent team</h2><p>Each agent has one job. Controller coordinates the workflow.</p></div><span className="agent-count">7 SPECIALISTS</span></div>
        <div className="agent-grid">{agents.map(([name,desc,Icon],i)=><div className="agent-card" key={name}><div className="agent-top"><div className="agent-icon"><Icon size={19}/></div><span className="idle"><i/> NOT CONNECTED</span></div><h3>{name} Agent</h3><p>{desc}</p><div className="agent-foot"><span>Stage {String(i+1).padStart(2,"0")}</span><span>Configure →</span></div></div>)}</div>
        <div className="bottom-grid"><div className="panel"><div className="panel-title"><h2>Workflow pipeline</h2><span>END-TO-END</span></div><div className="pipeline">{["Research","Script","Production","Quality review","SEO","Approval","Publish","Analytics"].map((step,i)=><div className="pipeline-step" key={step}><div className="step-number">{String(i+1).padStart(2,"0")}</div><span>{step}</span></div>)}</div></div>
        <div className="panel"><div className="panel-title"><h2>Next setup steps</h2><span>SETUP</span></div><div className="todo"><div><b>01</b><span><strong>Connect YouTube channel</strong><small>Authorize source and destination channels</small></span></div><div><b>02</b><span><strong>Configure AI provider</strong><small>Choose a provider and spending limits</small></span></div><div><b>03</b><span><strong>Run a test workflow</strong><small>Generate a private draft before publishing</small></span></div></div></div></div>
        <footer>YT Autopilot <span>·</span> Built for controlled, permission-based automation</footer>
      </section></main></div>;
}
function Stat({icon:Icon,label,note}){return <div className="stat-card"><div className="stat-head"><span>{label}</span><Icon size={17}/></div><strong>—</strong><small>{note}</small></div>}