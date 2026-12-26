import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req: Request) => {
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 if(req.method!=="POST") return new Response(JSON.stringify({error:"POST required"}),{status:405,headers:{...cors,"Content-Type":"application/json"}});
 try {
  const auth=req.headers.get("Authorization")||"";
  if(!auth.startsWith("Bearer ")) throw new Error("Sign in is required.");
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}}});
  const {data:userData,error:userError}=await supabase.auth.getUser();
  if(userError||!userData.user) throw new Error("Your login session is invalid. Sign in again.");
  const page=await fetch("https://www.youtube.com/@ashikvoice-h5u",{headers:{"User-Agent":"Mozilla/5.0"}});
  if(!page.ok) throw new Error("Could not read the public Ashik Voice channel page (HTTP "+page.status+").");
  const html=await page.text();
  const channelId=html.match(/"externalId":"(UC[a-zA-Z0-9_-]{20,})"/)?.[1]||html.match(/channel_id=(UC[a-zA-Z0-9_-]{20,})/)?.[1];
  if(!channelId) throw new Error("Could not resolve public channel ID for @ashikvoice-h5u.");
  const feed=await fetch("https://www.youtube.com/feeds/videos.xml?channel_id="+channelId,{headers:{"User-Agent":"Mozilla/5.0"}});
  if(!feed.ok) throw new Error("YouTube public feed failed (HTTP "+feed.status+").");
  const xml=await feed.text();
  const entries=[...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0,15);
  const videos=entries.map(([_,entry])=>{
   const get=(tag:string)=>entry.match(new RegExp("<"+tag+">(.*?)</"+tag+">","s"))?.[1]?.replace(/&amp;/g,"&")||"";
   return {videoId:get("yt:videoId"),title:get("title"),published:get("published")};
  }).filter(v=>/^[a-zA-Z0-9_-]{11}$/.test(v.videoId));
  const {data:prior,error:priorError}=await supabase.from("video_jobs").select("input").eq("user_id",userData.user.id).eq("job_type","ai_research").limit(500);
  if(priorError) throw priorError;
  const seen=new Set((prior||[]).map((r:any)=>r.input?.source_video_id).filter(Boolean));
  const fresh=videos.filter(v=>!seen.has(v.videoId));
  if(fresh.length){
   const rows=fresh.map(v=>({user_id:userData.user.id,job_type:"ai_research",media_kind:"short",status:"queued",input:{topic:v.title,source_video_id:v.videoId,source_url:"https://www.youtube.com/watch?v="+v.videoId,source_channel:"@ashikvoice-h5u",source_published_at:v.published,discovery_method:"public_youtube_rss",requested_outputs:["topic_analysis","original_script_brief","keywords","voiceover_plan","visual_plan"],rights_rule:"Public metadata is research only. Do not download or reuse original video/audio without ownership or permission."}}));
   const {error}=await supabase.from("video_jobs").insert(rows); if(error) throw error;
  }
  return new Response(JSON.stringify({ok:true,channel:"@ashikvoice-h5u",discovered:videos.length,queued:fresh.length,duplicates:videos.length-fresh.length}),{headers:{...cors,"Content-Type":"application/json"}});
 } catch(e) {return new Response(JSON.stringify({error:e instanceof Error?e.message:String(e)}),{status:400,headers:{...cors,"Content-Type":"application/json"}});}
});