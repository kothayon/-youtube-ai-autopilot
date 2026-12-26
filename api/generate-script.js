export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Sign in required." });
  const supabaseUrl = process.env.VITE_SUPABASE_URL || "https://xaabgsqadhhrngcicbea.supabase.co";
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_Klq0V8lELNdfhnJutdpOlg_rFmRO4Kh";
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) return res.status(503).json({ error: "GEMINI_API_KEY is missing from Vercel Production environment." });
  try {
    const userRes = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: supabaseKey, Authorization: "Bearer " + token } });
    if (!userRes.ok) return res.status(401).json({ error: "Your login session is invalid. Sign in again." });
    const user = await userRes.json();
    const { job_id } = req.body || {};
    if (!job_id) return res.status(400).json({ error: "job_id is required." });
    const jobRes = await fetch(supabaseUrl + "/rest/v1/video_jobs?id=eq." + encodeURIComponent(job_id) + "&user_id=eq." + encodeURIComponent(user.id) + "&select=id,job_type,input,media_kind", { headers: { apikey: supabaseKey, Authorization: "Bearer " + token } });
    if (!jobRes.ok) throw new Error("Could not read your research task.");
    const rows = await jobRes.json();
    if (!rows.length || rows[0].job_type !== "ai_research") return res.status(404).json({ error: "Research task not found." });
    const job = rows[0];
    const input = job.input || {};
    const topic = input.title || input.topic || "Untitled topic";
    const source = input.source_url || "";
    const prompt = `Write an original Bengali YouTube Shorts script inspired only by the topic/metadata below. Do NOT copy, reproduce, or closely paraphrase any source video's dialogue, narration, or creative expression. Do not invent facts. If evidence is missing, phrase cautiously. Return valid JSON only with keys: hook, title, script, scene_plan (array of {scene, visual, narration}), description, tags (array), voiceover_notes. Target 35-55 seconds, natural spoken Bengali, strong opening, clear ending. Topic: ${topic}. Source channel: ${input.channel || "unknown"}. Published: ${input.published_at || "unknown"}. Source URL for context only: ${source}`;
    const aiRes = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(geminiKey), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.7 } }) });
    const aiData = await aiRes.json();
    if (!aiRes.ok) throw new Error(aiData?.error?.message || "Gemini generation failed (HTTP " + aiRes.status + ").");
    const raw = aiData?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
    let script;
    try { script = JSON.parse(raw); } catch { throw new Error("Gemini returned an invalid script format. Please retry."); }
    const updateRes = await fetch(supabaseUrl + "/rest/v1/video_jobs?id=eq." + encodeURIComponent(job_id) + "&user_id=eq." + encodeURIComponent(user.id), { method: "PATCH", headers: { apikey: supabaseKey, Authorization: "Bearer " + token, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ output: { ...(job.output || {}), script, generated_by: "gemini-2.5-flash" }, status: "completed", finished_at: new Date().toISOString(), error_message: null }) });
    if (!updateRes.ok) throw new Error("Script was generated but could not be saved to the queue.");
    return res.status(200).json({ ok: true, script });
  } catch (error) {
    return res.status(500).json({ error: error?.message || "Unexpected script generation error." });
  }
}