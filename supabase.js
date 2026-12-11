const LUB_SUPABASE_URL = "https://czjbrrqeywnsaridiyqg.supabase.co/rest/v1/=";
const LUB_SUPABASE_ANON_KEY = "sb_publishable_QCf_XuGMxQTh5BlKFSfpug_gYFpu8YW";

window.lubSupabase = window.supabase.createClient(
  LUB_SUPABASE_URL,
  LUB_SUPABASE_ANON_KEY
);
