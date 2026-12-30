import { createClient } from '@supabase/supabase-js';

// The publishable key is meant to ship in the browser: it grants nothing beyond what
// the database's row-level security policies allow. Never put a secret key here.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://xfivsdalirigtdkpwopp.supabase.co';
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_Z7qK2nQAvK6OPoEcuBOwGw_hIXmQA5T';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
