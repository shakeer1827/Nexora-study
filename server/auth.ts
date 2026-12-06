import { ServiceError } from './aiProvider.js';

export interface VerifiedUser {
  id: string;
  email: string;
}

export function getSupabasePublicEnv(): { url: string; anonKey: string } | null {
  const rawUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!rawUrl || !anonKey || rawUrl.includes('your-project-ref') || anonKey.includes('your-supabase-anon-key')) {
    return null;
  }
  let url = rawUrl.replace(/\/+$/, '');
  try {
    url = new URL(rawUrl).origin;
  } catch {
    return null;
  }
  return { url, anonKey };
}

export async function requireAuthenticatedUser(headers: Record<string, string | string[] | undefined>): Promise<VerifiedUser> {
  const supa = getSupabasePublicEnv();
  if (!supa) {
    throw new ServiceError(
      503,
      'SUPABASE_NOT_CONFIGURED',
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.'
    );
  }

  const rawAuth = headers.authorization || headers.Authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ServiceError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization bearer token.');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new ServiceError(401, 'UNAUTHORIZED', 'Empty access token.');
  }

  const res = await fetch(`${supa.url}/auth/v1/user`, {
    headers: {
      apikey: supa.anonKey,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new ServiceError(401, 'INVALID_SESSION', 'Your session has expired or is invalid. Please sign in again.');
  }

  const user = (await res.json()) as { id?: string; email?: string };
  if (!user.id) {
    throw new ServiceError(401, 'INVALID_SESSION', 'Unable to verify authenticated user.');
  }

  return { id: user.id, email: user.email || '' };
}
