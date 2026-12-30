import { createClient } from '@supabase/supabase-js';

// The publishable key is meant to ship in the browser: it grants nothing beyond what
// the database's row-level security policies allow. Never put a secret key here.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://xfivsdalirigtdkpwopp.supabase.co';
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_Z7qK2nQAvK6OPoEcuBOwGw_hIXmQA5T';

/**
 * With no network, answer database calls at once. Otherwise supabase-js retries each read for
 * about seven seconds before the app can show its saved copy. Sign-in calls are left alone: a
 * made-up refusal there could end the session.
 */
const fetchUnlessOffline: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!navigator.onLine && url.includes('/rest/v1/')) {
    return Promise.resolve(
      new Response(JSON.stringify({ message: 'Network unavailable' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    );
  }
  return fetch(input, init);
};

export const supabase = createClient(supabaseUrl, supabaseKey, {
  global: { fetch: fetchUnlessOffline },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
