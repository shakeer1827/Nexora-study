import path from 'node:path';
import dotenv from 'dotenv';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { dispatchApiRequest } from './server/handlers.js';

// Load .env.local into server process.env for local API routes (never exposed unless VITE_ prefixed)
dotenv.config({ path: path.resolve(__dirname, '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

function studyverseApiPlugin(): Plugin {
  return {
    name: 'studyverse-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', async () => {
          let parsedBody: Record<string, unknown> = {};
          const raw = Buffer.concat(chunks).toString('utf8').trim();
          if (raw) {
            try {
              parsedBody = JSON.parse(raw) as Record<string, unknown>;
            } catch {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'INVALID_JSON', message: 'Request body must be valid JSON.' }));
              return;
            }
          }

          const result = await dispatchApiRequest(
            req.method || 'GET',
            req.url || '/api/health',
            req.headers,
            parsedBody
          );

          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(result.body));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), studyverseApiPlugin()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
});
