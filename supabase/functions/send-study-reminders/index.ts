// Supabase Edge Function: Scheduled Study Reminder Dispatcher
// Deploy with: supabase functions deploy send-study-reminders
// Schedule via Supabase pg_cron or Dashboard Cron every 5 minutes.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceKey) {
    return new Response(
      JSON.stringify({ error: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in Edge Function secrets.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const nowIso = new Date().toISOString();

  const { data: dueNotifications, error } = await supabase
    .from('notifications')
    .select('id, user_id, title, body, action_url')
    .is('sent_at', null)
    .lte('scheduled_for', nowIso)
    .limit(100);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let processed = 0;
  for (const note of dueNotifications || []) {
    await supabase
      .from('notifications')
      .update({ sent_at: nowIso })
      .eq('id', note.id);
    processed += 1;
  }

  return new Response(JSON.stringify({ ok: true, processed }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
