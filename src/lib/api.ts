import { supabase } from './supabase';

export class ApiClientError extends Error {
  code: string;
  status: number;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function getAccessToken(): Promise<string> {
  if (!supabase) {
    throw new ApiClientError(503, 'SUPABASE_NOT_CONFIGURED', 'Supabase is not configured.');
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new ApiClientError(401, 'UNAUTHORIZED', 'Please log in to continue.');
  }
  return token;
}

export async function apiRequest<T>(
  path: string,
  options?: { method?: 'GET' | 'POST'; body?: Record<string, unknown>; requireAuth?: boolean }
): Promise<T> {
  const method = options?.method || 'GET';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options?.requireAuth !== false) {
    headers.Authorization = `Bearer ${await getAccessToken()}`;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 45_000);

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(options?.body || {}) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError(408, 'REQUEST_TIMEOUT', 'The server took too long to respond. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      String(data.error || 'API_ERROR'),
      String(data.message || `Request failed with status ${res.status}`)
    );
  }
  return data as T;
}
