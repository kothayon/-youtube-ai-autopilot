import { createClient } from "@supabase/supabase-js";

// Supabase publishable keys are designed for browser use.
// Never put service-role keys, OAuth secrets, or refresh tokens here.
const url = import.meta.env.VITE_SUPABASE_URL || "https://xaabgsqadhhrngcicbea.supabase.co";
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_Klq0V8lELNdfhnJutdpOlg_rFmRO4Kh";

export const supabaseConfigured = Boolean(url && key);
export const supabase = supabaseConfigured ? createClient(url, key) : null;