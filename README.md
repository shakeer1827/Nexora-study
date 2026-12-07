# NEXORA STUDY — Your Personal AI Study Mentor

NEXORA STUDY is a full-stack AI study mentor built with **React + TypeScript + Vite + Tailwind CSS**, **Supabase** (PostgreSQL, Authentication, Row Level Security, Storage, Edge Functions), and a modular **server-side open-weight LLM integration**.

## 1. Quick Setup

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Configure Environment Variables (`.env.local`)
Edit `.env.local` in the project root (`c:\Users\SHAKEER\study verse\.env.local`):

```env
# Required for Vite Frontend + Supabase Auth (MUST have VITE_ prefix)
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY

# Optional: Server-side Open-Weight AI Provider (NEVER prefix with VITE_)
AI_BASE_URL=https://api.groq.com/openai/v1
AI_MODEL=llama-3.3-70b-versatile
AI_API_KEY=

# Optional: YouTube Data API v3 (falls back to direct YouTube search URLs if omitted)
YOUTUBE_API_KEY=

# Optional: Web Push VAPID Keys (generate via: npx web-push generate-vapid-keys)
VITE_VAPID_PUBLIC_KEY=
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:support@studyverse.app
```

> **Important Vite Rule:** Browser code only reads variables prefixed with `VITE_`. Never place `AI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `YOUTUBE_API_KEY`, or `VAPID_PRIVATE_KEY` in any `VITE_*` variable.

### Step 3: Run Supabase SQL Migrations
In your Supabase Dashboard → **SQL Editor**, run in order:
1. `supabase/migrations/001_initial_schema.sql` (creates all 19 tables, indexes, and Row Level Security policies)
2. `supabase/migrations/002_storage_and_triggers.sql` (creates the auto-profile signup trigger on `auth.users` and private `study-materials` Storage bucket with user-scoped RLS)

### Step 4: Configure Supabase Auth URLs
In Supabase Dashboard → **Authentication → URL Configuration**:
- Set **Site URL** to `http://localhost:5173` (and your Vercel URL in production).
- Add **Redirect URLs**: `http://localhost:5173/**`.
- (Optional) Enable Google OAuth under **Authentication → Providers → Google**.

### Step 5: Start Development Server
```bash
npm run dev
```

## 2. Deployment (Vercel + Supabase)
- Push to GitHub and import into **Vercel** (`vercel.json` routes `/api/*` to `api/[...route].ts` and SPA routes to `/index.html`).
- Add the exact same environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, etc.) in Vercel → Project Settings → Environment Variables.
- Optionally deploy `supabase/functions/send-study-reminders/index.ts` as a Supabase Edge Function on a cron schedule for background push delivery.
