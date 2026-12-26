import React,{useState} from "react";

const specialists=[
 ["Download Agent","Authorized direct-file import and media intake"],
 ["Research Agent","Topic discovery and fact checking"],
 ["Script Agent","Hooks, outlines and narration"],
 ["Video Agent","Shorts and long-form production"],
 ["Thumbnail Agent","Artwork and thumbnail workflow"],
 ["SEO Agent","Titles, descriptions and tags"],
 ["Publishing Agent","Approved YouTube uploads"],
 ["Analytics Agent","Performance tracking and feedback"]
];

export default function AgentCommandCenter({session,supabase,onNotice,onRefresh,mode="overview"}){
 const [url,setUrl]=useState("");
 const [rights,setRights]=useState(false);
 const [busy,setBusy]=useState(false);
 const [task,setTask]=useState("Run the next eligible production tasks");
 async function queueDownload(e){
  e.preventDefault();
  if(!session?.user?.id)return onNotice("Sign in before creating a download task.");
  let parsed;
  try{parsed=new URL(url.trim())}catch{return onNotice("Enter a valid direct media-file URL.");}
  if(["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtu.be"].includes(parsed.hostname))return onNotice("YouTube watch links cannot be downloaded by this agent. Use an original file or an authorized direct media-file URL.");
  if(!/^https?:$/.test(parsed.protocol))return onNotice("Only HTTP or HTTPS media URLs are supported.");
  if(!rights)return onNotice("Confirm that you own this file or have permission to download and reuse it.");
  setBusy(true);
  try{
   const {data:job,error}=await supabase.from("video_jobs").insert({
    user_id:session.user.id,job_type:"download_ingest",media_kind:"short",status:"queued",
    input:{agent:"download",source_url:parsed.href,permission_confirmed:true,requested_outputs:["download","validate","store_private"],orchestrated_by:"boss_agent"}
   }).select("id").single();
   if(error)throw error;
   const {data:result,error:workerError}=await supabase.functions.invoke("download-agent-worker",{body:{job_id:job.id}});
   if(workerError)throw workerError;
   if(result?.error)throw new Error(result.error);
   onNotice("Download complete. The authorized video is saved in your private Video Library.");
   setUrl("");setRights(false);onRefresh?.();
  }catch(err){onNotice("Could not queue download task: "+(err?.message||String(err)));}
  finally{setBusy(false);}
 }
 async function runBoss(e){
  e.preventDefault();
  if(!session?.user?.id)return onNotice("Sign in before creating a Boss Agent task.");
  setBusy(true);
  try{
   const {error}=await supabase.from("video_jobs").insert({
    user_id:session.user.id,job_type:"boss_orchestration",media_kind:"short",status:"queued",
    input:{agent:"boss",task:task.trim(),delegates:specialists.map(x=>x[0]),policy:"Delegate work to specialist agents; only use original or explicitly authorized media; require human approval before publishing.",execution_note:"Orchestration worker and AI provider are not yet configured."}
   });
   if(error)throw error;
   onNotice("Boss Agent task saved to the queue. Autonomous delegation will start after its server-side orchestration worker is deployed.");
   onRefresh?.();
  }catch(err){onNotice("Could not queue Boss Agent task: "+(err?.message||String(err)));}
  finally{setBusy(false);}
 }
 if(!session?.user?.id)return <div className="panel"><h2>Agent command center</h2><p className="muted">Sign in to queue agent tasks. Agent execution requires server-side workers.</p></div>;
 return <div className="panel agent-command">
  <span className="tag">MASTER CONTROL · MULTI-AGENT</span>
  <h2>Boss Agent · Master Controller</h2>
  <p className="muted">One controller coordinates specialist agents and tracks tasks. AI generation and unattended publishing remain disabled until their providers, worker and correct destination channel are configured.</p>
  <div className="specialist-grid">{specialists.map((a,i)=><div className="specialist" key={a[0]}><b>{a[0]}</b><small>{a[1]}</small><em>{i===0?"Worker deployed":"AI integration required"}</em></div>)}</div>
  {mode==="overview"&&<form onSubmit={runBoss} className="boss-form">
   <label>Instruction for Boss Agent</label><input value={task} onChange={e=>setTask(e.target.value)} required/>
   <button className="primary" disabled={busy||!task.trim()}>{busy?"Saving task…":"Queue Boss Agent task"}</button>
  </form>}
  {mode==="download"&&<form onSubmit={queueDownload} className="boss-form">
   <div className="module-divider"></div><h2>Download Agent</h2>
   <p className="muted">Accepts an authorized direct media-file URL. YouTube watch-page URLs are not download sources. The secure worker is deployed. It accepts authorized direct media-file URLs only; a YouTube watch-page link is not a downloadable file source.</p>
   <label>Direct media-file URL</label><input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://your-storage.example/video.mp4" required/>
   <label className="toggle"><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/> I own this file or have permission to download and reuse it.</label>
   <button className="primary" disabled={busy||!rights}>{busy?"Queueing…":"Queue Download Agent task"}</button>
  </form>}
 </div>;
}
