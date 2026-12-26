import React,{useEffect,useState} from "react";
import {supabase} from "./lib/supabase";
import "./style-v2.css";
import AgentCommandCenter from "./agents/AgentCommandCenter";

const NAV=[["Overview","⌂"],["Channels","▣"],["Video Library","▤"],["Production Queue","＋"],["Publishing","◷"],["Analytics","▥"],["Agent Settings","⚙"]];
const errorText=(e)=>e?.message||e?.error_description||e?.details||String(e||"Unknown error");
const PAGE_COPY={
"Overview":["Your content command center","Plan, create, review and publish from one workspace."],
"Channels":["YouTube channels","Connect the channel you own as source and the channel you manage as destination."],
"Video Library":["Your media library","Review source assets and generated video files."],
"Production Queue":["Production workspace","Create a research task and move it through the production stages."],
"Publishing":["Publishing desk","Review private drafts and scheduled uploads."],
"Analytics":["Performance insights","Track published content and learn what works."],
"Agent Settings":["Automation settings","Control safety, limits and workflow preferences."]
};
const pageFromUrl=()=>{const q=new URLSearchParams(location.search);if(q.has("youtube_connected"))return "Channels";const p=q.get("page");return NAV.some(([n])=>n===p)?p:"Overview"};
export default function App(){
 const [session,setSession]=useState(null),[authReady,setAuthReady]=useState(false),[email,setEmail]=useState(""),[authMsg,setAuthMsg]=useState(""),[busy,setBusy]=useState(""),[refreshing,setRefreshing]=useState(false),[showProviderSetup,setShowProviderSetup]=useState(false),[page,setPage]=useState(pageFromUrl);
 const [channels,setChannels]=useState([]),[assets,setAssets]=useState([]),[jobs,setJobs]=useState([]),[publishes,setPublishes]=useState([]),[analytics,setAnalytics]=useState([]),[counts,setCounts]=useState({assets:0,scheduled:0,published:0,views:0}),[notice,setNotice]=useState(()=>new URLSearchParams(location.search).has("youtube_connected")?"Returned from Google authorization. Check the connected accounts below.":""),[error,setError]=useState("");
 const [topic,setTopic]=useState(""),[brief,setBrief]=useState(""),[format,setFormat]=useState("short"),[privacy,setPrivacy]=useState("private"),[dailyLimit,setDailyLimit]=useState(2),[autoPublish,setAutoPublish]=useState(false);
 const [sourceUrl,setSourceUrl]=useState(""),[sourcePreview,setSourcePreview]=useState(null),[sourceBusy,setSourceBusy]=useState(false),[uploadBusy,setUploadBusy]=useState(false),[rightsConfirmed,setRightsConfirmed]=useState(false);
 useEffect(()=>{let alive=true;if(!supabase){setAuthMsg("Supabase is not configured. Check the public project URL and publishable key.");setAuthReady(true);return()=>{alive=false}}supabase.auth.getSession().then(({data,error})=>{if(error)throw error;if(alive){setSession(data.session);setAuthReady(true)}}).catch(e=>{if(alive){setAuthMsg("Session check failed: "+errorText(e));setAuthReady(true)}});const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>{if(alive)setSession(s)});return()=>{alive=false;subscription.unsubscribe()}},[]);
 useEffect(()=>{const pop=()=>setPage(pageFromUrl());addEventListener("popstate",pop);return()=>removeEventListener("popstate",pop)},[]);
 function go(p){setPage(p);const url=p==="Overview"?location.pathname:"?page="+encodeURIComponent(p);history.pushState({}, "",url);setNotice("");}
 async function refresh(){
  if(!session?.user?.id||!supabase)return;setError("");setRefreshing(true);
  try {
  const uid=session.user.id;
  const [c,a,j,p,an]=await Promise.all([
   supabase.from("channel_connections").select("id,channel_title,channel_id,channel_role,is_active").eq("user_id",uid).order("created_at",{ascending:false}),
   supabase.from("media_assets").select("*").eq("user_id",uid).order("created_at",{ascending:false}).limit(50),
   supabase.from("video_jobs").select("*").eq("user_id",uid).order("created_at",{ascending:false}).limit(100),
   supabase.from("publish_jobs").select("*").eq("user_id",uid).order("created_at",{ascending:false}).limit(50),
   supabase.from("analytics_snapshots").select("*").eq("user_id",uid).order("captured_at",{ascending:false}).limit(100)
  ]);
  const err=[c,a,j,p,an].find(x=>x.error)?.error;if(err){setError(err.message);return}
  setChannels(c.data||[]);setAssets(a.data||[]);setJobs(j.data||[]);setPublishes(p.data||[]);setAnalytics(an.data||[]);
  setCounts({assets:a.data?.length||0,scheduled:p.data?.filter(x=>["queued","scheduled"].includes(x.status)).length||0,published:p.data?.filter(x=>x.status==="published").length||0,views:(an.data||[]).reduce((n,x)=>n+Number(x.views||0),0)});
  const {data:settings,error:settingsError}=await supabase.from("automation_settings").select("*").eq("user_id",uid).maybeSingle();
  if(settingsError)throw settingsError;
  if(settings){setPrivacy(settings.default_privacy||"private");setDailyLimit(settings.daily_publish_limit||2);setAutoPublish(false)}
  } catch(e) { setError("Could not refresh workspace: "+errorText(e)); } finally { setRefreshing(false); }
 }
 useEffect(()=>{if(session?.user?.id)refresh()},[session?.user?.id]);
 async function loginGoogle(){setBusy("login");setAuthMsg("");try{if(!supabase)throw new Error("Supabase is not configured.");const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:"https://youtube-ai-autopilot-new.vercel.app/?page=Channels"}});if(error)throw error;}catch(e){setAuthMsg("Google login failed: "+errorText(e));setNotice("Google sign-in failed: "+errorText(e));setBusy("")}}
 async function loginEmail(e){e.preventDefault();setBusy("login");setAuthMsg("");try{if(!supabase)throw new Error("Supabase is not configured.");const {error}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin}});if(error)throw error;setAuthMsg("Login link sent. Open your email to sign in.");}catch(e){setAuthMsg("Email login failed: "+errorText(e));}finally{setBusy("")}}
 async function startYouTubeConnect(role){setBusy(role);setNotice("");try{if(!supabase)throw new Error("Supabase is not configured.");const {data,error}=await supabase.functions.invoke("youtube-oauth",{body:{role}});if(error)throw error;if(data?.error)throw new Error(data.error);if(!data?.authorization_url)throw new Error("OAuth response did not include an authorization URL. Check Edge Function secrets and callback configuration.");sessionStorage.removeItem("yt_pending_connect_role");location.assign(data.authorization_url);}catch(e){let message=errorText(e);try{const body=await e.context?.json();if(body?.error)message=body.error}catch{}setNotice("YouTube connection failed: "+message);setBusy("")}}
 async function connect(role){if(!session?.user?.id){try{sessionStorage.setItem("yt_pending_connect_role",role)}catch{}setNotice("Sign in with Google to connect this YouTube channel. You will return here automatically.");await loginGoogle();return}await startYouTubeConnect(role)}
 useEffect(()=>{if(!session?.user?.id)return;let role="";try{role=sessionStorage.getItem("yt_pending_connect_role")||""}catch{}if(role==="source"||role==="destination"){startYouTubeConnect(role)}},[session?.user?.id]);
 async function addResearch(e){e.preventDefault();if(!session?.user?.id){setNotice("Guest preview only. Sign-in is temporarily hidden; saving production tasks requires authentication.");return}if(!topic.trim())return;setBusy("research");try{const {data,error}=await supabase.from("video_jobs").insert({user_id:session.user.id,job_type:"ai_research",media_kind:format,status:"queued",input:{topic:topic.trim(),brief:brief.trim(),format,language:"Bengali",requested_outputs:["research_summary","audience_angle","hooks","script_outline","keywords"],rights_rule:"Only original or explicitly authorized content."}}).select("*").single();if(error)throw error;setJobs([data,...jobs]);setTopic("");setBrief("");setNotice("Research task saved. AI execution is not enabled until a provider is configured.");}catch(e){setNotice("Could not add research task: "+errorText(e));}finally{setBusy("")}}
 async function nextStage(job,type){setBusy(job.id);try{const field=type==="ai_script"?"research_job_id":type==="seo"?"script_job_id":"seo_job_id";const duplicate=jobs.some(x=>x.job_type===type&&x.input?.[field]===job.id);if(duplicate){setNotice("This stage already exists.");return}const input={topic:job.input?.topic||"Untitled",format:job.media_kind||"short",[field]:job.id,brief:job.input?.brief||"",rights_rule:"Original or licensed assets only."};const {data,error}=await supabase.from("video_jobs").insert({user_id:session.user.id,job_type:type,media_kind:job.media_kind||"short",status:"queued",input}).select("*").single();if(error)throw error;setJobs([data,...jobs]);setNotice(type+" task added. It is queued, not yet AI-generated.");}catch(e){setNotice("Could not add workflow stage: "+errorText(e));}finally{setBusy("")}}
 async function saveSettings(){if(!session?.user?.id){setNotice("Guest preview only. Saving settings requires authentication.");return}setBusy("settings");try{const {error}=await supabase.from("automation_settings").upsert({user_id:session.user.id,default_privacy:privacy,daily_publish_limit:Number(dailyLimit),auto_publish_enabled:false,timezone:"Asia/Kolkata"},{onConflict:"user_id"});if(error)throw error;setNotice("Settings saved.");}catch(e){setNotice("Could not save settings: "+errorText(e));}finally{setBusy("")}}
 async function discoverAshikVideos(){
  if(!session?.user?.id){setNotice("Sign in before starting automatic source discovery.");return}
  setBusy("discover");setNotice("");
  try{
   const {data,error}=await supabase.functions.invoke("ashik-source-discovery",{body:{}});
   if(error)throw error;
   if(data?.error)throw new Error(data.error);
   setNotice("Source scan complete: "+data.discovered+" public videos checked, "+data.queued+" new research tasks queued, "+data.duplicates+" duplicates skipped. Original video files were not downloaded.");
   await refresh();
  }catch(e){setNotice("Automatic source discovery failed: "+errorText(e));}
  finally{setBusy("")}
 }
 async function previewPublicVideo(e){
  e.preventDefault();setSourcePreview(null);setNotice("");setSourceBusy(true);
  try{
   const url=new URL(sourceUrl.trim());
   if(!["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtu.be"].includes(url.hostname))throw new Error("Enter a valid YouTube video URL.");
   let videoId="";
   if(url.hostname.includes("youtu.be"))videoId=url.pathname.split("/").filter(Boolean)[0]||"";
   else videoId=url.searchParams.get("v")||url.pathname.split("/").filter(Boolean).pop()||"";
   if(!/^[a-zA-Z0-9_-]{11}$/.test(videoId))throw new Error("Could not read a valid YouTube video ID from this URL.");
   const response=await fetch("https://www.youtube.com/oembed?url="+encodeURIComponent("https://www.youtube.com/watch?v="+videoId)+"&format=json");
   if(!response.ok)throw new Error("YouTube public metadata request failed (HTTP "+response.status+"). The video may be unavailable or embedding may be disabled.");
   const meta=await response.json();
   setSourcePreview({videoId,title:meta.title||"YouTube video",author:meta.author_name||"Unknown channel",thumbnail:meta.thumbnail_url||"",url:"https://www.youtube.com/watch?v="+videoId});
   setNotice("Public video details found. This is a link preview only—not a downloaded video file.");
  }catch(err){setNotice("Could not inspect YouTube link: "+errorText(err));}
  finally{setSourceBusy(false);}
 }
 async function uploadOwnedVideo(e){
  e.preventDefault();const form=e.currentTarget;const file=form.elements.videoFile?.files?.[0];
  if(!file)return setNotice("Choose a video file first.");
  if(!rightsConfirmed)return setNotice("Confirm that you own this video or have permission to reuse it.");
  if(!session?.user?.id)return setNotice("Sign in before uploading a video.");
  const allowed=["video/mp4","video/quicktime","video/webm","video/x-matroska"];
  if(!allowed.includes(file.type))return setNotice("Unsupported video type. Use MP4, MOV, WebM or MKV.");
  if(file.size>524288000)return setNotice("File is larger than the 500 MB upload limit.");
  setUploadBusy(true);setNotice("");
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
  const path=session.user.id+"/"+crypto.randomUUID()+"-"+safeName;
  let uploaded=false;
  try{
   const {error:storageError}=await supabase.storage.from("creator-videos").upload(path,file,{contentType:file.type,upsert:false});
   if(storageError)throw storageError;uploaded=true;
   const {data,error:dbError}=await supabase.from("media_assets").insert({
    user_id:session.user.id,source_type:"upload",source_url:null,source_video_id:null,
    title:file.name,description:null,media_kind:format,storage_path:path,
    permission_confirmed:true,content_hash:null,duration_seconds:null,status:"ready",
    metadata:{original_name:file.name,mime_type:file.type,size_bytes:file.size,ingest_method:"manual_upload"}
   }).select("*").single();
   if(dbError)throw dbError;
   setAssets(current=>[data,...current]);setCounts(current=>({...current,assets:current.assets+1}));
   setNotice("Video uploaded securely to your private library. It has NOT been uploaded to YouTube yet.");
   form.reset();setRightsConfirmed(false);
  }catch(err){
   if(uploaded){try{await supabase.storage.from("creator-videos").remove([path]);}catch{}}
   setNotice("Video upload failed: "+errorText(err));
  }finally{setUploadBusy(false);}
 }
 async function runTestWorkflow(){setBusy("test");setNotice("");try{if(!supabase||!session?.user?.id)throw new Error("Guest preview only. Saving a test task requires authentication.");const {data,error}=await supabase.from("video_jobs").insert({user_id:session.user.id,job_type:"ai_research",media_kind:"short",status:"queued",input:{topic:"Autopilot system connectivity test",brief:"Safe test record only. Do not generate or publish content.",format:"short",language:"Bengali",is_test:true,requested_outputs:["connectivity_check"],rights_rule:"Test record; no external content."}}).select("*").single();if(error)throw error;setJobs(prev=>[data,...prev]);setNotice("Test passed: Supabase accepted a test queue record. AI generation and YouTube publishing are not tested or enabled yet.");}catch(e){setNotice("Test workflow failed: "+errorText(e));}finally{setBusy("")}}
 async function signOut(){setBusy("signout");setNotice("");try{if(!supabase)throw new Error("Supabase is not configured.");const {error}=await supabase.auth.signOut();if(error)throw error;}catch(e){setNotice("Sign out failed: "+errorText(e));}finally{setBusy("")}}
 function configureAI(){setShowProviderSetup(v=>!v);setNotice("AI provider setup requires a server-side API key. Do not paste provider keys into this browser page.");}
 if(!authReady)return <div className="loading-screen">Loading your workspace…</div>;
 const guestMode=!session;

 const title=PAGE_COPY[page]||PAGE_COPY.Overview;
 return <div className="layout"><aside className="sidebar"><div className="brand"><span className="brand-mark">▶</span><div><b>YT AUTOPILOT</b><small>CREATOR WORKSPACE · V2</small></div></div><div className="nav-label">WORKSPACE</div>{NAV.map(([n,ic])=><button key={n} className={"nav-link "+(page===n?"active":"")} title={n} aria-current={page===n?"page":undefined} onClick={()=>go(n)}><span>{ic}</span>{n}</button>)}<div className="side-bottom"><span>● Private by default</span><small>{session?.user?.email||"Guest preview"}</small>{session&&<button onClick={signOut} disabled={busy==="signout"}>{busy==="signout"?"Signing out…":"Sign out"}</button>}</div></aside>
 <main className="main"><header className="topbar"><div><small>WORKSPACE / {page.toUpperCase()}</small><b>{session?.user?.email||"Guest preview"}</b></div><button className="refresh" onClick={refresh} disabled={refreshing}>{refreshing?"Refreshing…":"↻ Refresh data"}</button></header><section className="content" key={page}><div className="page-heading"><div><span className="eyebrow">MULTI-AGENT CONTROL CENTER</span><h1>{title[0]}</h1><p>{title[1]}</p></div><span className="format-pill">SHORTS + LONG-FORM</span></div>
 <div className="safety"><b>✓ Safe publishing enabled</b><span>New uploads stay private until reviewed. Only use content you own or are authorized to publish.</span></div>{guestMode&&<div className="feedback"><b>Guest preview mode</b><span>Browse the dashboard without signing in. Sign in with Google only when you connect a YouTube channel or save workspace changes.</span></div>}
 {error&&<div className="alert">{error}</div>}{notice&&<div className="feedback">{notice}</div>}
 {page==="Overview"&&<><AgentCommandCenter session={session} supabase={supabase} onNotice={setNotice} onRefresh={refresh}/><div className="section-title"><div><h2>Production overview</h2><p>Live records from your workspace.</p></div></div><div className="stat-grid">{[["Video assets",counts.assets],["Scheduled",counts.scheduled],["Published",counts.published],["Tracked views",counts.views.toLocaleString()]].map(x=><div className="stat" key={x[0]}><small>{x[0]}</small><strong>{x[1]}</strong></div>)}</div><div className="section-title"><div><h2>Workflow stages</h2><p>Stages are enabled only when their execution service is configured.</p></div></div><div className="agent-grid">{[["Research","Find topics and verify facts"],["Script","Create hooks and narration"],["Video","Build Shorts and long-form"],["Thumbnail","Create video artwork"],["SEO","Titles, descriptions and tags"],["Publishing","Schedule approved uploads"],["Analytics","Measure and improve"]].map((x,i)=><div className="agent" key={x[0]}><span>0{i+1}</span><b>{x[0]} Agent</b><small>{x[1]}</small><em>Setup required</em></div>)}</div><div className="panel"><h2>Connected channels</h2>{channels.length?channels.map(c=><p key={c.id}>{c.channel_title} · {c.channel_role}</p>):<p className="muted">No channels connected. Open Channels to connect them.</p>}</div></>}
 {page==="Channels"&&<><div className="two-grid"><div className="panel"><span className="tag">SOURCE · IMPORT</span><h2>Ashik Voice</h2><p className="muted">@ashikvoice-h5u</p><p>Connect the Google account that owns or manages this source channel.</p><button className="primary" disabled={!!busy} onClick={()=>connect("source")}>{busy==="source"?"Connecting…":"Connect source channel"}</button></div><div className="panel"><span className="tag">DESTINATION · PUBLISH</span><h2>BA Storytime</h2><p className="muted">@ba_storytime</p><p>Connect the Google account that manages the destination channel.</p><button className="primary" disabled={!!busy} onClick={()=>connect("destination")}>{busy==="destination"?"Connecting…":"Connect destination channel"}</button></div></div><div className="panel"><h2>Connected accounts</h2>{channels.length?channels.map(c=><p key={c.id}>{c.channel_title} · {c.channel_role} · {c.is_active?"Active":"Inactive"}</p>):<p className="muted">No YouTube account connected yet.</p>}</div><p className="muted">Important: public videos are not automatically reusable. Get permission from the rights holder before importing or republishing source videos.</p></>}
 {page==="Video Library"&&<><div className="panel form-panel"><span className="tag">AUTOMATIC SOURCE DISCOVERY</span><h2>Find new Ashik Voice videos automatically</h2><p className="muted">The agent reads the public channel feed, collects new video links and queues research tasks. It does not download or republish other people's videos.</p><button className="primary" type="button" onClick={discoverAshikVideos} disabled={busy==="discover"||!session?.user?.id}>{busy==="discover"?"Scanning public channel…":"Find new videos automatically"}</button></div><AgentCommandCenter mode="download" session={session} supabase={supabase} onNotice={setNotice} onRefresh={refresh}/><div className="panel form-panel"><span className="tag">DOWNLOAD / IMPORT MODULE</span><h2>Inspect a public YouTube link</h2><p className="muted">This checks public video details only. YouTube does not provide downloadable video files through its public metadata API, so no third-party downloader is used.</p><form onSubmit={previewPublicVideo}><label>Public YouTube video URL</label><input type="url" required value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…"/><button className="primary" disabled={sourceBusy}>{sourceBusy?"Checking link…":"Check public video"}</button></form>{sourcePreview&&<div className="source-preview">{sourcePreview.thumbnail&&<img src={sourcePreview.thumbnail} alt="YouTube thumbnail"/>}<div><b>{sourcePreview.title}</b><small>{sourcePreview.author} · {sourcePreview.videoId}</small><a href={sourcePreview.url} target="_blank" rel="noreferrer">Open on YouTube</a></div></div>}<div className="module-divider"></div><h2>Upload a video file you own</h2><p className="muted">Upload an original/authorized MP4, MOV, WebM or MKV file from your phone. Files are stored privately in your Supabase workspace (maximum 500 MB per file).</p><form onSubmit={uploadOwnedVideo}><label>Video file</label><input name="videoFile" type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska" required/><label className="toggle"><input type="checkbox" checked={rightsConfirmed} onChange={e=>setRightsConfirmed(e.target.checked)}/> I own this video or have permission to reuse and upload it.</label><button className="primary" disabled={uploadBusy||!rightsConfirmed}>{uploadBusy?"Uploading securely…":"Upload to private library"}</button></form></div><div className="panel"><h2>Media assets ({assets.length})</h2>{assets.length?assets.map(a=><div className="record" key={a.id}><b>{a.title||"Untitled media"}</b><span>{a.source_type} · {a.media_kind||"—"} · {a.status}</span>{a.storage_path&&<small className="muted">Private file stored in your library</small>}</div>):<p className="muted">No saved media assets yet.</p>}</div></>}
 {page==="Production Queue"&&<><form className="panel form-panel" onSubmit={addResearch}><span className="tag">STEP 01 · RESEARCH</span><h2>Start a new video</h2><label>Video topic or working title</label><input required value={topic} onChange={e=>setTopic(e.target.value)} placeholder="Write the topic…"/><label>Brief / instructions</label><textarea rows="4" value={brief} onChange={e=>setBrief(e.target.value)} placeholder="Audience, language, tone, key points…"/><label>Format</label><select value={format} onChange={e=>setFormat(e.target.value)}><option value="short">YouTube Shorts</option><option value="long">Long-form video</option></select><button className="primary" disabled={!!busy}>{busy==="research"?"Saving…":"Add research task"}</button><small>This saves a queue item only; no AI content is generated yet.</small></form><div className="panel"><h2>Production tasks ({jobs.length})</h2>{jobs.length?jobs.map(j=><div className="record" key={j.id}><b>{j.input?.topic||j.job_type}</b><span>{j.job_type} · {j.media_kind||"—"} · {j.status}</span><div className="actions">{j.job_type==="ai_research"&&<button onClick={()=>nextStage(j,"ai_script")} disabled={!!busy}>Create script task</button>}{j.job_type==="ai_script"&&<button onClick={()=>nextStage(j,"seo")} disabled={!!busy}>Create SEO task</button>}{j.job_type==="seo"&&<button onClick={()=>nextStage(j,"ai_video")} disabled={!!busy}>Create video task</button>}</div></div>):<p className="muted">No production tasks yet.</p>}</div></>}
 {page==="Publishing"&&<div className="panel"><h2>Publishing jobs ({publishes.length})</h2>{publishes.length?publishes.map(p=><div className="record" key={p.id}><b>{p.title||"Untitled upload"}</b><span>{p.status} · {p.privacy_status||"private"} · {p.scheduled_at||"Not scheduled"}</span></div>):<p className="muted">No publishing jobs. Upload integration is not active until OAuth and publisher service are verified.</p>}</div>}
 {page==="Analytics"&&<div className="panel"><h2>Analytics snapshots ({analytics.length})</h2>{analytics.length?analytics.map(a=><div className="record" key={a.id}><b>{Number(a.views||0).toLocaleString()} views · {a.likes||0} likes · {a.comments||0} comments</b><span>{a.captured_at||"Date unavailable"}</span></div>):<p className="muted">No analytics data has been collected yet.</p>}</div>}
 {page==="Agent Settings"&&<><div className="panel form-panel"><h2>AI provider setup</h2><p className="muted">AI generation is awaiting setup. Provider credentials must be stored as server-side secrets, never in browser code or Supabase public tables.</p><button className="primary" type="button" onClick={configureAI}>{showProviderSetup?"Hide provider setup":"Configure AI provider"}</button>{showProviderSetup&&<div className="feedback"><b>Required server-side setup</b><p>Add one provider key to Supabase Edge Function secrets, for example GEMINI_API_KEY or OPENAI_API_KEY. Select the provider and configure the matching server-side generation function before running live generation. No API key is requested or stored in this page.</p></div>}<button className="primary" type="button" onClick={runTestWorkflow} disabled={!!busy}>{busy==="test"?"Running test…":"Run test workflow"}</button></div><div className="panel form-panel"><h2>Safety and automation</h2><label>Default upload privacy</label><select value={privacy} onChange={e=>setPrivacy(e.target.value)}><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select><label>Daily publishing limit</label><input type="number" min="1" max="20" value={dailyLimit} onChange={e=>setDailyLimit(e.target.value)}/><label className="toggle"><input type="checkbox" checked={autoPublish} disabled/> Auto-publishing is off: every upload needs your approval</label><button className="primary" onClick={saveSettings} disabled={!!busy}>{busy==="settings"?"Saving…":"Save settings"}</button><p className="muted">AI generation, rendering, upload and analytics sync require separate provider integrations. Settings do not activate missing services.</p></div></>}
 <footer>YT Autopilot · Private creator workspace</footer></section></main></div>;
}
