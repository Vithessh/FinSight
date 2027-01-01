import { createClient } from '@supabase/supabase-js';

const url = import.meta.env?.VITE_SUPABASE_URL?.trim();
const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

const urlParams = typeof window === 'undefined'
  ? []
  : [new URLSearchParams(window.location.hash.slice(1)), new URLSearchParams(window.location.search)];
export const recoveryRequested = urlParams.some(params => params.get('type') === 'recovery');
export const authCallbackFailed = urlParams.some(params => params.has('error') || params.has('error_code'));
let recoveryUserId = null;
export const confirmedRecoveryUser = () => recoveryUserId;

let client = null;
let configurationError = '';

if (!url || !key) {
  configurationError = 'FinSight is not connected yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your environment.';
} else if (!key.startsWith('sb_publishable_')) {
  configurationError = 'Use the Supabase publishable key (sb_publishable_), never a privileged key.';
} else {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsedUrl.hostname)) {
      throw new Error('HTTPS required');
    }
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    // Capture a recovery event even if URL parsing finishes before React mounts.
    client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') recoveryUserId = session?.user?.id || null;
      else if (event === 'SIGNED_OUT') recoveryUserId = null;
    });
  } catch {
    configurationError = 'Invalid Supabase configuration. Check the project URL and publishable key.';
  }
}

export const supabase = client;
export const supabaseConfigurationError = configurationError;
