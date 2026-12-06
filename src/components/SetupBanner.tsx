import { AlertTriangle, Terminal } from 'lucide-react';
import { supabaseConfigError } from '../lib/supabase';

export function SupabaseSetupBanner() {
  if (!supabaseConfigError) return null;

  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
        <div className="space-y-2 text-sm">
          <p className="font-semibold">Supabase Configuration Required</p>
          <p className="text-amber-900/90 dark:text-amber-200/90">{supabaseConfigError}</p>
          <div className="rounded-lg bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800/60 p-3 font-mono text-xs space-y-1">
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 mb-1">
              <Terminal className="h-3.5 w-3.5" />
              <span>.env.local (project root — Vite requires the VITE_ prefix)</span>
            </div>
            <div>VITE_SUPABASE_URL=https://your-project-ref.supabase.co</div>
            <div>VITE_SUPABASE_ANON_KEY=your-supabase-anon-key</div>
          </div>
          <p className="text-xs text-amber-800 dark:text-amber-300">
            Then run <code className="font-mono font-semibold">supabase/migrations/001_initial_schema.sql</code> and{' '}
            <code className="font-mono font-semibold">002_storage_and_triggers.sql</code> in the Supabase SQL Editor, and restart Vite.
          </p>
        </div>
      </div>
    </div>
  );
}

export function AISetupNotice({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-4 text-sm text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-100">
      <p className="font-semibold mb-1">Server-Side AI Provider Not Configured</p>
      <p className="text-indigo-900/90 dark:text-indigo-200/90">{message}</p>
      <p className="mt-2 text-xs font-mono bg-white/80 dark:bg-slate-900/80 rounded-lg px-3 py-2 border border-indigo-200/80 dark:border-indigo-800">
        AI_BASE_URL=https://api.groq.com/openai/v1 | AI_MODEL=llama-3.3-70b-versatile | AI_API_KEY=your_server_key
      </p>
    </div>
  );
}
