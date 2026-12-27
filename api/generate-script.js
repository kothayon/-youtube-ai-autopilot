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
    const jobRes = await fetch(supabaseUrl + "/rest/v1/video_jobs?id=eq." + encodeURIComponent(job_id) + "&user_id=eq." + encodeURIComponent(user.id) + "&select=id,job_type,input,media_kind,output", { headers: { apikey: supabaseKey, Authorization: "Bearer " + token } });
    if (!jobRes.ok) throw new Error("Could not read your research task.");
    const rows = await jobRes.json();
    if (!rows.length || rows[0].job_type !== "ai_research") return res.status(404).json({ error: "Research task not found." });
    const job = rows[0];
    const input = job.input || {};
    const topic = input.title || input.topic || "Untitled Bengali story";
    const brief = input.brief || "";
    const prompt = [
      "You are a Bengali long-form fiction writer and screenplay director.",
      "Create a completely ORIGINAL Bengali story. Never copy or closely paraphrase any existing story, website, book, or supplied copyrighted passage.",
      "Preferred blended genres: Attitude, মনুষ্যত্ব, Romantic, Love, Family Connection. Use the user's topic and brief as direction.",
      "Write natural spoken Bengali, emotional but believable dialogue, clear character identities, strong opening hook, and a satisfying twist or cliffhanger.",
      "CRITICAL VOICE RULES:",
      "1) Split narration and direct character dialogue into ordered segments.",
      "2) Narrator speaks only narration. Each character speaks only their own direct dialogue.",
      "3) A character with no direct dialogue must NOT get a voice assignment and must remain silent.",
      "4) Never make every character speak. Do not turn actions, expressions, or scene descriptions into dialogue.",
      "5) Each speaking character gets a stable unique character_id and distinct voice_profile (gender presentation, age impression, pitch, texture, pace, accent, personality).",
      "6) Voice IDs must be null because no TTS provider voice catalog has been connected yet. Do not invent provider voice IDs.",
      "7) For every segment include speaker_id, segment_type (narration or dialogue), text, emotion, delivery, scene_number, and visual_prompt. For narration speaker_id must be narrator. For dialogue speaker_id must match a speaking character.",
      "8) Keep the narrator separate from the character voice roster. Character roster contains only characters who actually speak.",
      "Return valid JSON only with keys: hook, title, script, characters, segments, scene_plan, description, tags, voiceover_notes.",
      "characters is an array of {character_id,name,role,voice_profile,voice_id:null}.",
      "segments is an array of {order,segment_type,speaker_id,text,emotion,delivery,scene_number,visual_prompt}.",
      "scene_plan is an array of {scene,visual,narration,characters_present}.",
      ...(job.media_kind === "long" ? ["FORMAT: YouTube long-form story video, target duration 80-90 minutes (1 hour 20-30 minutes).", "Write a full-length Bengali story, not a summary, synopsis, outline, or short story. Aim for approximately 9,000-11,000 spoken Bengali words, with 10-14 substantial chapters/scenes, continuous plot progression, detailed emotional development, meaningful dialogue, and a proper ending.", "Return the COMPLETE story in script, not just a sample. Include chapter-wise scene_plan. Keep narrator and character dialogue separated in ordered segments throughout.", "If the full output cannot fit, return valid JSON with complete chapters so far and set continuation_required:true; never pretend a partial script is complete."] : ["FORMAT: YouTube Shorts, target duration 45-60 seconds.", "Write a complete short story with ordered narration/dialogue segments."]),
      "Topic: " + topic,
      "User brief: " + brief,
      "Language: Bengali."
    ].join("\n");
    const aiRes = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(geminiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.8, maxOutputTokens: job.media_kind === "long" ? 32768 : 8192 } })
    });
    const aiData = await aiRes.json();
    if (!aiRes.ok) throw new Error(aiData?.error?.message || "Gemini generation failed (HTTP " + aiRes.status + ").");
    const raw = aiData?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
    let script;
    try { script = JSON.parse(raw); } catch { throw new Error("Gemini returned an invalid script format. Please retry."); }
    if (!Array.isArray(script.segments) || !Array.isArray(script.characters)) throw new Error("Gemini did not return the required character and dialogue structure. Please retry.");
    const speakingIds = new Set(script.segments.filter(s => s.segment_type === "dialogue").map(s => s.speaker_id));
    script.characters = script.characters.filter(c => speakingIds.has(c.character_id)).map(c => ({ ...c, voice_id: null }));
    script.segments = script.segments.map((s, i) => ({ ...s, order: Number(s.order) || i + 1, voice_required: s.segment_type === "narration" || (s.segment_type === "dialogue" && s.speaker_id !== "narrator") }));
    const updateRes = await fetch(supabaseUrl + "/rest/v1/video_jobs?id=eq." + encodeURIComponent(job_id) + "&user_id=eq." + encodeURIComponent(user.id), {
      method: "PATCH",
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ output: { ...(job.output || {}), script, generated_by: "gemini-3.5-flash-lite", target_duration: job.media_kind === "long" ? "80-90 minutes" : "45-60 seconds", voice_system: "speaker-separated-v1" }, status: "succeeded", finished_at: new Date().toISOString(), error_message: null })
    });
    if (!updateRes.ok) { const saveError = await updateRes.text(); throw new Error("Script generated, but queue save failed: " + saveError.slice(0, 700)); }
    const savedRows = await updateRes.json();
    if (!Array.isArray(savedRows) || savedRows.length !== 1) throw new Error("Script generated, but no matching queue row was updated. Check task ownership and database permissions.");
    return res.status(200).json({ ok: true, script });
  } catch (error) {
    return res.status(500).json({ error: error?.message || "Unexpected script generation error." });
  }
}
