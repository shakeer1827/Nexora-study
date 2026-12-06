import { dispatchApiRequest } from '../server/handlers.js';

interface ReqLike {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

function resolveApiUrl(rawUrl: string | undefined): string {
  const input = rawUrl || '/api/health';
  try {
    const parsed = new URL(input, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath) {
      parsed.searchParams.delete('__path');
      const cleanSubpath = rewrittenPath.replace(/^\/+/, '');
      const qs = parsed.searchParams.toString();
      return `/api/${cleanSubpath}${qs ? `?${qs}` : ''}`;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return input;
  }
}

export default async function handler(req: ReqLike, res: ResLike) {
  let body: Record<string, unknown> = {};
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      body = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      res.status(400).json({ error: 'INVALID_JSON', message: 'Request body must be valid JSON.' });
      return;
    }
  } else if (typeof req.body === 'object' && req.body !== null) {
    body = req.body as Record<string, unknown>;
  }

  const targetUrl = resolveApiUrl(req.url);
  const result = await dispatchApiRequest(req.method || 'GET', targetUrl, req.headers, body);
  res.status(result.status).json(result.body);
}
