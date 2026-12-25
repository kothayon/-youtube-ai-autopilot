import { useCallback, useEffect, useState } from "react";
import { Activity, Bot, Clapperboard, Clock3, Film, Gauge, Image, LayoutDashboard, ListVideo, Search, Settings, ShieldCheck, Sparkles, UploadCloud, Youtube, BarChart3, CircleDot, LogOut, RefreshCw, Mail } from "lucide-react";
import { supabase, supabaseConfigured } from "./lib/supabase";

const AUTH_REDIRECT_URL = "https://youtube-ai-autopilot-g1wznratg-kothayon.vercel.app";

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
  const [active,setActive] = useState(()=>new URLSearchParams(window.location.search).get("page") || "Overview");
  const [session,setSession] = useState(null);
  const [email,setEmail] = useState("");
  const [authMessage,setAuthMessage] = useState("");
  const [loading,setLoading] = useState(false);
  const [refreshing,setRefreshing] = useState(false);
  const [stats,setStats] = useState({assets:"—",scheduled:"—",published:"—",views:"—"});
  const [channels,setChannels] = useState([]);
  const [dataError,setDataError] = useState("");

  const loadDashboard = useCallback(async (userId) => {
    if (!supabase || !userId) return;
    setRefreshing(true); setDataError("");
    const [assets,jobs,published,analytics,channelRows] = await Promise.all([
      supabase.from("media_assets").select("id",{count:"exact",head:true}).eq("user_id",userId),
      supabase.from("publish_jobs").select("id",{count:"exact",head:true}).eq("user_id",userId).in("status",["scheduled","queued"]),
      supabase.from("publish_jobs").select("id",{count:"exact",head:true}).eq("user_id",userId).eq("status","published"),
      supabase.from("analytics_snapshots").select("views").eq("user_id",userId),
      supabase.from("channel_connections").select("id,channel_title,channel_role,is_active").eq("user_id",userId).eq("is_active",true)
    ]);
    const firstError=[assets,jobs,published,analytics,channelRows].find(x=>x.error)?.error;
    if(firstError) setDataError(firstError.message);
    else {
      const totalViews=(analytics.data||[]).reduce((sum,row)=>sum+Number(row.views||0),0);
      setStats({assets:assets.count??0,scheduled:jobs.count??0,published:published.count??0,views:totalViews.toLocaleString()});
      setChannels(channelRows.data||[]);
    }
    setRefreshing(false);
  },[]);

  useEffect(()=>{
    if(!supabase) return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{ if(session?.user?.id) loadDashboard(session.user.id); },[session?.user?.id,loadDashboard]);

  async function signInWithGoogle(){
    if(!supabase) return;
    setLoading(true); setAuthMessage("");
    const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:AUTH_REDIRECT_URL}});
    if(error){setAuthMessage(error.message);setLoading(false);}
  }

  async function sendLoginLink(e){
    e.preventDefault(); if(!supabase||!email.trim())return;
    setLoading(true);setAuthMessage("");
    const {error}=await supabase.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:AUTH_REDIRECT_URL}});
    setAuthMessage(error?error.message:"Login link sent. Open your email on this device and tap the link to sign in.");
    setLoading(false);
  }
  async function signOut(){await supabase?.auth.signOut();setStats({assets:"—",scheduled:"—",published:"—",views:"—"});}

  if(!supabaseConfigured) return <div className="auth-screen"><div className="auth-card"><div className="brand-icon"><Bot size={24}/></div><h1>Supabase setup needed</h1><p>Set the Supabase URL and publishable key in your deployment environment, then reload this page.</p></div></div>;
  if(!session) return <div className="auth-screen"><form className="auth-card" onSubmit={sendLoginLink}><div className="brand-icon"><Bot size={24}/></div><div className="eyebrow">YT AUTOPILOT · SECURE SIGN IN</div><h1>Sign in to your workspace</h1><p>Sign in securely with Google or receive a one-time link by email. Only your own account data will be visible.</p><button type="button" className="oauth-button" onClick={signInWithGoogle} disabled={loading}><span className="google-mark">G</span>Continue with Google</button><div className="auth-divider"><span>OR CONTINUE WITH EMAIL</span></div><label htmlFor="email">Email address</label><input id="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/><button className="primary" disabled={loading}><Mail size={16}/>{loading?"Sending…":"Send secure login link"}</button>{authMessage&&<div className="auth-message">{authMessage}</div>}<small>Authentication is handled by Supabase. No password is stored in this app.</small></form></div>;

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-icon"><Bot size={22}/></div><div><b>YT AUTOPILOT</b><small>AI WORKSPACE</small></div></div><div className="workspace-label">WORKSPACE</div>
      <nav>{nav.map(([label,Icon])=><a key={label} href={label==="Overview"?"./":"?page="+encodeURIComponent(label)} className={active===label?"nav-item selected":"nav-item"} aria-current={active===label?"page":undefined}><Icon size={18}/><span>{label}</span></a>)}</nav>
      <div className="sidebar-bottom"><div className="secure"><ShieldCheck size={17}/><span>Private by default</span></div><small>{session.user.email}</small><button className="logout" onClick={signOut}><LogOut size={14}/> Sign out</button></div>
    </aside>
    <main className="main"><header className="topbar"><div className="crumb">Workspace <span>/</span> {active}</div><div className="top-right"><span className="status"><i className="green-dot"/> Supabase connected</span><button className="icon-button" onClick={()=>loadDashboard(session.user.id)} title="Refresh data"><RefreshCw size={16}/></button><div className="avatar">{(session.user.email||"U").slice(0,1).toUpperCase()}</div></div></header>
      <section className="content"><div className="welcome"><div><div className="eyebrow"><CircleDot size={13}/> MULTI-AGENT CONTROL CENTER</div><h1>{active==="Overview"?"Your content command center":active}</h1><p>Coordinate your YouTube production workflow from research to performance insights.</p></div><div className="date-chip">SHORTS + LONG-FORM</div></div>
        <div className="notice"><ShieldCheck size={19}/><div><b>Safe publishing is enabled</b><span>New videos remain private until you review and approve them. Only use content you own or are authorized to publish.</span></div></div>
        <div className="mobile-workspace-tabs">{nav.map(([label,Icon])=><a key={label} href={label==="Overview"?"./":"?page="+encodeURIComponent(label)} className={active===label?"active":""} aria-current={active===label?"page":undefined}><Icon size={15}/>{label}</a>)}</div>
        {active === "Overview" && <>
        <div className="section-heading"><div><h2>Production overview</h2><p>Live counts from your Supabase workspace.</p></div><button className="refresh-button" onClick={()=>loadDashboard(session.user.id)} disabled={refreshing}><RefreshCw size={14} className={refreshing?"spin":""}/>{refreshing?"Refreshing":"Refresh data"}</button></div>
        {dataError&&<div className="error-banner">Database query error: {dataError}</div>}
        <div className="stats-grid"><Stat icon={Film} label="Video assets" value={stats.assets} note="Saved media assets"/><Stat icon={Clock3} label="Scheduled" value={stats.scheduled} note="Queued or scheduled uploads"/><Stat icon={Activity} label="Published" value={stats.published} note="Published jobs"/><Stat icon={Gauge} label="Tracked views" value={stats.views} note="Total views in analytics snapshots"/></div>
        <div className="section-heading agent-heading"><div><h2>AI agent team</h2><p>Agent cards are the planned workflow roles; execution services are not connected yet.</p></div><span className="agent-count">7 SPECIALISTS</span></div>
        <div className="agent-grid">{agents.map(([name,desc,Icon],i)=><div className="agent-card" key={name}><div className="agent-top"><div className="agent-icon"><Icon size={19}/></div><span className="idle"><i/> AWAITING SETUP</span></div><h3>{name} Agent</h3><p>{desc}</p><div className="agent-foot"><span>Stage {String(i+1).padStart(2,"0")}</span><span>Not active yet</span></div></div>)}</div>
        <div className="bottom-grid"><div className="panel"><div className="panel-title"><h2>Connected channels</h2><span>{channels.length} ACTIVE</span></div>{channels.length?<div className="channel-list">{channels.map(c=><div key={c.id}><Youtube size={17}/><span><b>{c.channel_title}</b><small>{c.channel_role} channel</small></span></div>)}</div>:<p className="empty-state">No YouTube channels connected yet. OAuth setup is the next milestone.</p>}</div>
          <div className="panel"><div className="panel-title"><h2>Next setup steps</h2><span>SETUP</span></div><div className="todo"><div><b>01</b><span><strong>Connect YouTube channel</strong><small>Authorize source and destination channels</small></span></div><div><b>02</b><span><strong>Configure AI provider</strong><small>Choose a provider and spending limits</small></span></div><div><b>03</b><span><strong>Run a test workflow</strong><small>Generate a private draft before publishing</small></span></div></div></div></div>
                <footer>YT Autopilot <span>·</span> Signed in as {session.user.email}</footer>
        </>}
        {active !== "Overview" && <WorkspacePage active={active} channels={channels} session={session} /> }
      </section></main></div>;
}
function Stat({icon:Icon,label,value,note}){return <div className="stat-card"><div className="stat-head"><span>{label}</span><Icon size={17}/></div><strong>{value}</strong><small>{note}</small></div>}
function WorkspacePage({active,channels,session}) {
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState("");
  async function connect(role) {
    if(!supabase) return;
    setBusy(role); setMessage("");
    const {data,error}=await supabase.functions.invoke("youtube-oauth",{body:{role}});
    if(error || !data?.authorization_url) {
      setMessage(data?.error || error?.message || "YouTube connection could not start. Server OAuth secrets may be missing.");
      setBusy("");
      return;
    }
    window.location.assign(data.authorization_url);
  }
  const descriptions = {
    "Video Library":"Authorized source videos and generated media will appear here.",
    "Production Queue":"Scripts, editing tasks and videos waiting for review will appear here.",
    "Publishing":"Approved videos and scheduled uploads will appear here. New uploads stay private by default.",
    "Analytics":"Views and performance snapshots will appear here after publishing and analytics sync.",
    "Agent Settings":"Agent execution is not enabled yet. Connect channels first, then configure AI providers and spending limits."
  };
  if(active==="Channels") return <div className="workspace-page">
    <div className="section-heading"><div><h2>YouTube channel connections</h2><p>Connect each channel using the Google account that manages it.</p></div></div>
    <div className="channel-connect-grid">
      <div className="panel"><div className="panel-title"><h2>Source channel</h2><span>IMPORT</span></div><p className="empty-state">Ashik Voice · @ashikvoice-h5u</p><button className="primary connect-button" disabled={!!busy} onClick={()=>connect("source")}>{busy==="source"?"Connecting…":"Connect source channel"}</button></div>
      <div className="panel"><div className="panel-title"><h2>Destination channel</h2><span>PUBLISH</span></div><p className="empty-state">BA Storytime · @ba_storytime</p><button className="primary connect-button" disabled={!!busy} onClick={()=>connect("destination")}>{busy==="destination"?"Connecting…":"Connect destination channel"}</button></div>
    </div>
    {channels.length>0&&<div className="panel connected-panel"><h2>Connected accounts</h2>{channels.map(c=><p key={c.id}>{c.channel_title} · {c.channel_role}</p>)}</div>}
    {message&&<div className="error-banner">{message}</div>}
    <div className="notice"><ShieldCheck size={19}/><div><b>Authorization is separate for each channel</b><span>Sign in with the Google account that owns or manages each channel. Reusing source videos still requires permission from the rights holder.</span></div></div>
  </div>;
  return <div className="workspace-page"><div className="panel page-empty"><h2>{active}</h2><p>{descriptions[active] || "This workspace section is being prepared."}</p><span className="idle"><i/> WAITING FOR SETUP</span></div></div>;
}
