import { useCallback, useEffect, useState } from "react";
import { Activity, Bot, Clapperboard, Clock3, Film, Gauge, Image, LayoutDashboard, ListVideo, Search, Settings, ShieldCheck, Sparkles, UploadCloud, Youtube, BarChart3, CircleDot, LogOut, RefreshCw, Mail } from "lucide-react";
import { supabase, supabaseConfigured } from "./lib/supabase";

const AUTH_REDIRECT_URL = window.location.origin;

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
  const active = new URLSearchParams(window.location.search).get("page") || "Overview";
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
    try {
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
    } catch(error) {
      setDataError(error instanceof Error?error.message:String(error));
    } finally {
      setRefreshing(false);
    }
  },[]);

  useEffect(()=>{
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({data,error})=>{
      if (!alive) return;
      if (error) setAuthMessage('Session error: ' + error.message);
      setSession(data?.session ?? null);
    }).catch(error=>{
      if (alive) setAuthMessage('Session error: ' + (error instanceof Error ? error.message : String(error)));
    });
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
    return ()=>{ alive=false; subscription.unsubscribe(); };
  },[]);
  useEffect(()=>{ if(session?.user?.id) loadDashboard(session.user.id); },[session?.user?.id,loadDashboard]);

  async function signInWithGoogle(){
    if(!supabase) return;
    setLoading(true); setAuthMessage("");
    try {
      const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:AUTH_REDIRECT_URL}});
      if(error) throw error;
    } catch(error) {
      setAuthMessage("Google sign-in failed: "+(error instanceof Error?error.message:String(error)));
      setLoading(false);
    }
  }

  async function sendLoginLink(e){
    e.preventDefault(); if(!supabase||!email.trim())return;
    setLoading(true);setAuthMessage("");
    try {
      const {error}=await supabase.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:AUTH_REDIRECT_URL}});
      if(error) throw error;
      setAuthMessage("Login link sent. Open your email on this device and tap the link to sign in.");
    } catch(error) {
      setAuthMessage("Email login failed: "+(error instanceof Error?error.message:String(error)));
    } finally {
      setLoading(false);
    }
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
      <section className="content"><div className="welcome"><div><div className="eyebrow"><CircleDot size={13}/> MULTI-AGENT CONTROL CENTER</div><h1>{active==="Overview"?"Your content command center":active}</h1><p>Coordinate your YouTube production workflow from research to performance insights.</p></div><div className="welcome-actions"><div className="date-chip">SHORTS + LONG-FORM</div><a className="primary connect-cta" href="?page=Channels"><Youtube size={16}/> Connect YouTube</a></div></div>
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
  const [rows,setRows]=useState([]);
  const [loadingRows,setLoadingRows]=useState(false);
  const [loadError,setLoadError]=useState("");
  const [ideaTitle,setIdeaTitle]=useState("");
  const [ideaBrief,setIdeaBrief]=useState("");
  const [mediaKind,setMediaKind]=useState("short");
  const [creating,setCreating]=useState(false);

  async function createResearchJob(e) {
    e.preventDefault();
    if(!ideaTitle.trim() || !session?.user?.id) return;
    setCreating(true); setMessage("");
    const payload = {
      user_id: session.user.id,
      job_type: "ai_research",
      media_kind: mediaKind,
      status: "queued",
      input: {
        topic: ideaTitle.trim(),
        brief: ideaBrief.trim(),
        format: mediaKind,
        requested_outputs: ["research_summary","audience_angle","hook_options","script_outline","seo_keywords"],
        safety: "Use original ideas or material explicitly authorized by the rights holder. Do not copy third-party videos."
      }
    };
    const {data,error}=await supabase.from("video_jobs").insert(payload).select("id,job_type,media_kind,status,error_message,created_at,input").single();
    if(error) setMessage("Could not create job: "+error.message);
    else {
      setRows(current=>[data,...current]);
      setIdeaTitle(""); setIdeaBrief("");
      setMessage("Research job saved to your production queue. AI processing is not connected yet.");
    }
    setCreating(false);
  }

  async function queueScript(researchJob) {
    if(!session?.user?.id || busy) return;
    const exists=rows.some(item=>item.job_type==="ai_script" && item.input?.research_job_id===researchJob.id);
    if(exists) { setMessage("A script task already exists for this research item."); return; }
    setBusy(researchJob.id); setMessage("");
    const topic=researchJob.input?.topic || "Untitled video";
    const brief=researchJob.input?.brief || "";
    const kind=researchJob.media_kind || "short";
    const {data,error}=await supabase.from("video_jobs").insert({
      user_id:session.user.id,
      job_type:"ai_script",
      media_kind:kind,
      status:"queued",
      input:{
        research_job_id:researchJob.id,
        topic,
        brief,
        format:kind,
        language:"Bengali unless specified otherwise",
        deliverables:kind==="short"
          ? ["3-second opening hook","voiceover script for a short video","scene-by-scene visual directions","on-screen captions","closing call to action"]
          : ["title options","opening hook","structured long-form narration","chapter/scene outline","visual directions","closing call to action"],
        writing_rules:["Write original content.","Do not reproduce copyrighted scripts or imitate a living creator.","Keep claims factual and flag anything requiring verification.","Match pacing to the selected format."]
      }
    }).select("id,job_type,media_kind,status,error_message,created_at,input,output").single();
    if(error) setMessage("Could not queue script: "+error.message);
    else { setRows(current=>[data,...current]); setMessage("Script task added. Actual AI writing will run after an AI provider is configured."); }
    setBusy("");
  }

  async function queueSeo(scriptJob) {
    if(!session?.user?.id || busy) return;
    const exists=rows.some(item=>item.job_type==="seo" && item.input?.script_job_id===scriptJob.id);
    if(exists) { setMessage("An SEO task already exists for this script."); return; }
    setBusy(scriptJob.id); setMessage("");
    const {data,error}=await supabase.from("video_jobs").insert({
      user_id:session.user.id,
      job_type:"seo",
      media_kind:scriptJob.media_kind || "short",
      status:"queued",
      input:{
        script_job_id:scriptJob.id,
        topic:scriptJob.input?.topic || "Untitled video",
        script_context:scriptJob.input?.deliverables || [],
        format:scriptJob.media_kind || "short",
        deliverables:["5 searchable title options","keyword-focused description","relevant tags","hashtags","thumbnail text ideas"],
        rules:["Do not invent view counts or performance claims.","Avoid keyword stuffing.","Use accurate metadata matching the actual video.","Prepare metadata in Bengali unless another language is requested."]
      }
    }).select("id,job_type,media_kind,status,error_message,created_at,input,output").single();
    if(error) setMessage("Could not queue SEO: "+error.message);
    else { setRows(current=>[data,...current]); setMessage("SEO task added to the queue. AI metadata drafting will run after an AI provider is configured."); }
    setBusy("");
  }

  async function queueVideo(seoJob) {
    if(!session?.user?.id || busy) return;
    const exists=rows.some(item=>item.job_type==="ai_video" && item.input?.seo_job_id===seoJob.id);
    if(exists) { setMessage("A video production task already exists for this SEO task."); return; }
    setBusy(seoJob.id); setMessage("");
    const {data,error}=await supabase.from("video_jobs").insert({
      user_id:session.user.id,
      job_type:"ai_video",
      media_kind:seoJob.media_kind || "short",
      status:"queued",
      input:{
        seo_job_id:seoJob.id,
        script_job_id:seoJob.input?.script_job_id || null,
        topic:seoJob.input?.topic || "Untitled video",
        format:seoJob.media_kind || "short",
        production_requirements:["original visuals only","voiceover and captions","scene timing matched to format","vertical 9:16 for Shorts; landscape 16:9 for long-form","save as private draft for review"],
        rights_rule:"Use only original, licensed, or explicitly authorized assets.",
        provider_status:"not_configured"
      }
    }).select("id,job_type,media_kind,status,error_message,created_at,input,output").single();
    if(error) setMessage("Could not queue video production: "+error.message);
    else { setRows(current=>[data,...current]); setMessage("Video production task added. Rendering is not active until a video provider is configured."); }
    setBusy("");
  }

  async function connect(role) {
    if (!supabase) { setMessage('Supabase client is not configured.'); return; }
    setBusy(role); setMessage('');
    try {
      const { data, error } = await supabase.functions.invoke('youtube-oauth', { body: { role } });
      if (error) throw new Error(error.message || 'Supabase Edge Function request failed.');
      if (data?.error) throw new Error(data.error);
      if (!data?.authorization_url) throw new Error('OAuth function did not return authorization_url.');
      const target = new URL(data.authorization_url);
      if (target.protocol !== 'https:') throw new Error('OAuth URL must use HTTPS.');
      window.location.assign(target.toString());
    } catch (error) {
      setMessage('YouTube connect failed: ' + (error instanceof Error ? error.message : String(error)));
      setBusy('');
    }
  }

  useEffect(()=>{
    if(active==="Channels" || !session?.user?.id || !supabase) return;
    let cancelled=false;
    const load=async()=>{
      setLoadingRows(true); setLoadError(""); setRows([]);
      let result;
      if(active==="Video Library") {
        result=await supabase.from("media_assets").select("id,title,source_type,media_kind,status,created_at,source_url").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(100);
      } else if(active==="Production Queue") {
        result=await supabase.from("video_jobs").select("id,job_type,media_kind,status,error_message,created_at,input,output").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(100);
      } else if(active==="Publishing") {
        result=await supabase.from("publish_jobs").select("id,title,status,privacy_status,scheduled_at,published_at,error_message,created_at").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(100);
      } else if(active==="Analytics") {
        result=await supabase.from("analytics_snapshots").select("id,views,likes,comments,watch_time_minutes,captured_at").eq("user_id",session.user.id).order("captured_at",{ascending:false}).limit(100);
      }
      if(cancelled) return;
      if(result?.error) setLoadError(result.error.message);
      else setRows(result?.data||[]);
      setLoadingRows(false);
    };
    load();
    return ()=>{cancelled=true;};
  },[active,session?.user?.id]);

  const descriptions = {
    "Video Library":"Your saved source videos and generated media assets.",
    "Production Queue":"Scripts, editing tasks and AI jobs currently in the workflow.",
    "Publishing":"Approved videos, privacy status and scheduled uploads.",
    "Analytics":"Performance snapshots collected from published videos.",
    "Agent Settings":"Agent execution is not enabled yet. Connect channels first, then configure AI providers and spending limits."
  };

  if(active==="Channels") return <div className="workspace-page">
    <div className="section-heading"><div><h2>YouTube channel connections</h2><p>Connect each channel using the Google account that manages it.</p></div></div>
    <div className="channel-connect-grid">
      <div className="panel"><div className="panel-title"><h2>Source channel</h2><span>IMPORT</span></div><p className="empty-state">Ashik Voice · @ashikvoice-h5u</p><button className="primary connect-button" disabled={!!busy} onClick={()=>connect("source")}>{busy==="source"?"Connecting…":channels.some(c=>c.channel_role==="source"||c.channel_role==="both")?"Reconnect source channel":"Connect source channel"}</button></div>
      <div className="panel"><div className="panel-title"><h2>Destination channel</h2><span>PUBLISH</span></div><p className="empty-state">BA Storytime · @ba_storytime</p><button className="primary connect-button" disabled={!!busy} onClick={()=>connect("destination")}>{busy==="destination"?"Connecting…":channels.some(c=>c.channel_role==="destination"||c.channel_role==="both")?"Reconnect destination channel":"Connect destination channel"}</button></div>
    </div>
    {channels.length>0&&<div className="panel connected-panel"><h2>Connected accounts</h2>{channels.map(c=><p key={c.id}>{c.channel_title} · {c.channel_role}</p>)}</div>}
    {message&&<div className="error-banner">{message}</div>}
    <div className="notice"><ShieldCheck size={19}/><div><b>Authorization is separate for each channel</b><span>Sign in with the Google account that owns or manages each channel. Reusing source videos still requires permission from the rights holder.</span></div></div>
  </div>;

  if(active==="Agent Settings") return <AgentSettingsPanel session={session} />;
  if(active==="Publishing") return <PublishingPanel session={session} channels={channels} />;

  const fields = {
    "Video Library":[["title","Title"],["source_type","Source"],["media_kind","Format"],["status","Status"],["created_at","Added"]],
    "Production Queue":[["job_type","Task"],["media_kind","Format"],["status","Status"],["error_message","Error"],["created_at","Created"]],
    "Publishing":[["title","Video"],["status","Status"],["privacy_status","Privacy"],["scheduled_at","Scheduled"],["published_at","Published"],["error_message","Error"]],
    "Analytics":[["views","Views"],["likes","Likes"],["comments","Comments"],["watch_time_minutes","Watch time (min)"],["captured_at","Captured"]]
  }[active] || [];

  const formatValue=(value)=>{
    if(value===null || value===undefined || value==="") return "—";
    if(typeof value==="string" && /_at$/.test(value)) return value;
    if(typeof value==="string" && /^\\d{4}-\\d{2}-\\d{2}T/.test(value)) return new Date(value).toLocaleString();
    return String(value);
  };

  return <div className="workspace-page">
    <div className="section-heading"><div><h2>{active}</h2><p>{descriptions[active]||"Workspace records"}</p></div><span className="agent-count">{rows.length} RECORDS</span></div>
    {loadError&&<div className="error-banner">Could not load {active.toLowerCase()}: {loadError}</div>}
    {active==="Production Queue"&&<form className="panel new-job-form" onSubmit={createResearchJob}>
      <div className="panel-title"><h2>Start a production</h2><span>STEP 1 · RESEARCH</span></div>
      <label htmlFor="idea-title">Video topic / working title</label>
      <input id="idea-title" required maxLength="180" value={ideaTitle} onChange={e=>setIdeaTitle(e.target.value)} placeholder="Example: A short story about a lost child"/>
      <label htmlFor="idea-brief">What should the video cover?</label>
      <textarea id="idea-brief" rows="4" maxLength="3000" value={ideaBrief} onChange={e=>setIdeaBrief(e.target.value)} placeholder="Audience, language, tone, key points and any instructions…"/>
      <label htmlFor="media-kind">Video format</label>
      <select id="media-kind" value={mediaKind} onChange={e=>setMediaKind(e.target.value)}><option value="short">YouTube Shorts</option><option value="long">Long-form video</option></select>
      <button className="primary" type="submit" disabled={creating}>{creating?"Saving…":"Add to research queue"}</button>
      <small>Creates a saved research task only. It will not upload or publish anything.</small>
    </form>}
    {message&&<div className={message.startsWith("Could not")?"error-banner":"auth-message"}>{message}</div>}

    {loadingRows?<div className="panel page-empty"><p>Loading your records…</p></div>:rows.length===0?<div className="panel page-empty"><h2>No records yet</h2><p>{active==="Video Library"?"Authorized media assets and generated videos will appear here.":active==="Production Queue"?"New research, script and video jobs will appear here.":active==="Publishing"?"Approved and scheduled uploads will appear here.":"Analytics will appear here after performance sync."}</p><span className="idle"><i/> WAITING FOR DATA</span></div>:<div className="panel records-panel">{rows.map(row=><div className="record-row" key={row.id}><div className="record-main"><b>{row.input?.topic||row.title||row.job_type||"Performance snapshot"}</b><small>{row.job_type||row.source_type||row.privacy_status||row.media_kind||"Record"} · {row.status||"Captured"}</small>{row.job_type==="ai_research"&&<button type="button" className="secondary-action" disabled={!!busy||rows.some(item=>item.job_type==="ai_script"&&item.input?.research_job_id===row.id)} onClick={()=>queueScript(row)}>{rows.some(item=>item.job_type==="ai_script"&&item.input?.research_job_id===row.id)?"Script task created":busy===row.id?"Adding…":"Create script task"}</button>}{row.job_type==="ai_script"&&<button type="button" className="secondary-action" disabled={!!busy||rows.some(item=>item.job_type==="seo"&&item.input?.script_job_id===row.id)} onClick={()=>queueSeo(row)}>{rows.some(item=>item.job_type==="seo"&&item.input?.script_job_id===row.id)?"SEO task created":busy===row.id?"Adding…":"Create SEO task"}</button>}{row.job_type==="seo"&&<button type="button" className="secondary-action" disabled={!!busy||rows.some(item=>item.job_type==="ai_video"&&item.input?.seo_job_id===row.id)} onClick={()=>queueVideo(row)}>{rows.some(item=>item.job_type==="ai_video"&&item.input?.seo_job_id===row.id)?"Video task created":busy===row.id?"Adding…":"Create video task"}</button>}</div><div className="record-details">{fields.filter(([key])=>row[key]!==null&&row[key]!==undefined&&row[key]!=="").map(([key,label])=><span key={key}><small>{label}</small><b>{formatValue(row[key])}</b></span>)}</div>{row.source_url&&<a href={row.source_url} target="_blank" rel="noreferrer">Open source</a>}</div>)}</div>}
  </div>;
}


function AgentSettingsPanel({session}) {
  const defaults={source_mode:"both",media_formats:["short","long"],default_privacy:"private",auto_publish_enabled:false,daily_publish_limit:2,timezone:"Asia/Kolkata"};
  const [settings,setSettings]=useState(defaults),[busy,setBusy]=useState(false),[message,setMessage]=useState("Loading saved settings…");
  useEffect(()=>{let alive=true;(async()=>{const {data,error}=await supabase.from("automation_settings").select("source_mode,media_formats,default_privacy,auto_publish_enabled,daily_publish_limit,timezone").eq("user_id",session.user.id).maybeSingle();if(!alive)return;if(data)setSettings({...defaults,...data});setMessage(error?"Could not load settings: "+error.message:"Settings ready.");})();return()=>{alive=false};},[session.user.id]);
  const save=async()=>{setBusy(true);setMessage("");let r=await supabase.from("automation_settings").update(settings).eq("user_id",session.user.id).select("user_id").maybeSingle();if(!r.error&&!r.data)r=await supabase.from("automation_settings").insert({user_id:session.user.id,...settings});setMessage(r.error?"Save failed: "+r.error.message:"Settings saved.");setBusy(false);};
  const toggle=(v)=>setSettings(s=>({...s,media_formats:s.media_formats.includes(v)?s.media_formats.filter(x=>x!==v):[...s.media_formats,v]}));
  return <div className="workspace-page"><div className="section-heading"><div><h2>Agent Settings</h2><p>Configure workflow behavior and publishing safety.</p></div></div><div className="panel settings-panel">
    <h3>Content workflow</h3><label>Source mode</label><select value={settings.source_mode} onChange={e=>setSettings(s=>({...s,source_mode:e.target.value}))}><option value="both">Both: source research + original ideas</option><option value="source">Connected source channel</option><option value="original">Original ideas only</option></select>
    <label>Video formats</label><div className="choice-row"><label><input type="checkbox" checked={settings.media_formats.includes("short")} onChange={()=>toggle("short")}/> Shorts</label><label><input type="checkbox" checked={settings.media_formats.includes("long")} onChange={()=>toggle("long")}/> Long-form</label></div>
    <h3>Publishing controls</h3><label>Default privacy</label><select value={settings.default_privacy} onChange={e=>setSettings(s=>({...s,default_privacy:e.target.value}))}><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select>
    <label className="switch-row"><input type="checkbox" checked={settings.auto_publish_enabled} onChange={e=>setSettings(s=>({...s,auto_publish_enabled:e.target.checked}))}/> Enable automatic publishing</label>
    <label>Daily publishing limit</label><input type="number" min="1" max="20" value={settings.daily_publish_limit} onChange={e=>setSettings(s=>({...s,daily_publish_limit:Number(e.target.value)}))}/>
    <label>Timezone</label><input value={settings.timezone} onChange={e=>setSettings(s=>({...s,timezone:e.target.value}))}/>
    <button className="primary" disabled={busy} onClick={save}>{busy?"Saving…":"Save settings"}</button><p className="settings-message">{message}</p>
  </div></div>;
}
function PublishingPanel({session,channels}) {
  const [assets,setAssets]=useState([]),[jobs,setJobs]=useState([]),[assetId,setAssetId]=useState(""),[channelId,setChannelId]=useState(""),[title,setTitle]=useState(""),[privacy,setPrivacy]=useState("private"),[scheduledAt,setScheduledAt]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("Loading publishing data…");
  const destinations=channels.filter(c=>c.channel_role==="destination"||c.channel_role==="both");
  const refresh=async()=>{const [a,j]=await Promise.all([supabase.from("media_assets").select("id,title,media_kind,status").eq("user_id",session.user.id).eq("status","ready").order("created_at",{ascending:false}),supabase.from("publish_jobs").select("id,title,status,privacy_status,scheduled_at,error_message").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(50)]);if(a.error||j.error)setMessage((a.error||j.error).message);else{setAssets(a.data||[]);setJobs(j.data||[]);setMessage("Publishing queue loaded.");}};
  useEffect(()=>{refresh();},[session.user.id]);
  useEffect(()=>{const a=assets.find(x=>x.id===assetId);if(a)setTitle(a.title||"");},[assetId,assets]);
  const submit=async(e)=>{e.preventDefault();if(!assetId||!channelId)return;setBusy(true);const {error}=await supabase.from("publish_jobs").insert({user_id:session.user.id,asset_id:assetId,destination_connection_id:channelId,title,privacy_status:privacy,scheduled_at:scheduledAt?new Date(scheduledAt).toISOString():null,status:"queued"});setMessage(error?"Could not save: "+error.message:"Publishing job saved to queue. Actual upload still needs the publishing worker.");if(!error){setAssetId("");setTitle("");setScheduledAt("");await refresh();}setBusy(false);};
  return <div className="workspace-page"><div className="section-heading"><div><h2>Publishing</h2><p>Prepare a video upload and choose its destination and privacy.</p></div><button className="refresh-button" onClick={refresh}>Refresh queue</button></div>
    <form className="panel new-job-form" onSubmit={submit}><div className="panel-title"><h2>Prepare upload</h2><span>REVIEW REQUIRED</span></div>
    <label>Ready video</label><select required value={assetId} onChange={e=>setAssetId(e.target.value)}><option value="">Choose a ready asset</option>{assets.map(a=><option key={a.id} value={a.id}>{a.title||"Untitled"} ({a.media_kind||"video"})</option>)}</select>
    <label>Destination channel</label><select required value={channelId} onChange={e=>setChannelId(e.target.value)}><option value="">Choose destination</option>{destinations.map(ch=><option key={ch.id} value={ch.id}>{ch.channel_title}</option>)}</select>
    <label>Title</label><input required maxLength="100" value={title} onChange={e=>setTitle(e.target.value)} placeholder="YouTube video title"/>
    <label>Privacy</label><select value={privacy} onChange={e=>setPrivacy(e.target.value)}><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select>
    <label>Schedule time (optional)</label><input type="datetime-local" value={scheduledAt} onChange={e=>setScheduledAt(e.target.value)}/>
    <button className="primary" disabled={busy||!assets.length||!destinations.length}>{busy?"Saving…":"Add to publishing queue"}</button><small>{!assets.length?"No ready video assets.":!destinations.length?"Connect a destination channel first.":"This creates a queue record only; automatic upload is not active yet."}</small></form>
    <div className="panel"><div className="panel-title"><h2>Publishing queue</h2><span>{jobs.length} JOBS</span></div>{jobs.length?jobs.map(j=><div className="record-row" key={j.id}><b>{j.title||"Untitled upload"}</b><small>{j.status} · {j.privacy_status} · {j.scheduled_at?new Date(j.scheduled_at).toLocaleString():"Not scheduled"}</small>{j.error_message&&<small>{j.error_message}</small>}</div>):<p className="empty-state">No publishing jobs yet.</p>}</div>{message&&<div className="auth-message">{message}</div>}
  </div>;
}
