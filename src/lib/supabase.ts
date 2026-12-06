import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

function normalizeSupabaseUrl(url: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.origin;
  } catch {
    return url.replace(/\/+$/, '');
  }
}

function validateSupabaseEnv(url: string, anonKey: string): string | null {
  if (!url || !anonKey) {
    return 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local (in the project root) and run the SQL migrations in supabase/migrations/ to enable live authentication.';
  }
  if (url.includes('your-project-ref') || anonKey.includes('your-supabase-anon-key')) {
    return 'Replace the placeholder values for VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local with your real Supabase project URL and anon key.';
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'VITE_SUPABASE_URL must start with https:// (for example: https://xyzcompany.supabase.co).';
    }
  } catch {
    return 'VITE_SUPABASE_URL is not a valid URL. Check .env.local.';
  }
  if (anonKey.length < 20) {
    return 'VITE_SUPABASE_ANON_KEY appears too short. Copy the full anon public key from Supabase -> Project Settings -> API.';
  }
  return null;
}

const cleanUrl = normalizeSupabaseUrl(rawUrl);
export const supabaseConfigError = validateSupabaseEnv(cleanUrl, rawAnonKey);
export const isSupabaseConfigured = supabaseConfigError === null;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(cleanUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
