import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  claimNotification,
  getDueReminder,
  reminderBody,
  unpaidMembers,
} from '../_shared/reminders.js';
import { configureWebPush, getSubscriptions, groupSubscriptions, sendToSubscriptions } from '../_shared/push.js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request) => {
  try {
    return await handleRequest(request);
  } catch (error) {
    console.error('send-reminders failed', error?.message ?? 'unknown error');
    return response({ error: 'Reminder job failed' }, 500);
  }
});

async function handleRequest(request) {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response({ error: 'Method not allowed' }, 405);
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (!cronSecret || request.headers.get('x-cron-secret') !== cronSecret) {
    return response({ error: 'Unauthorized' }, 401);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL'),
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  configureWebPush();

  const { data: tontines, error: tontinesError } = await supabase
    .from('tontines')
    .select('id, slug, name, amount, currency, start_date, week_end_day, deadline_day_offset, deadline_time, push_enabled, reminder_days, reminder_hour')
    .eq('push_enabled', true);
  if (tontinesError) return response({ error: tontinesError.message }, 500);

  const sent = [];
  const now = new Date();
  for (const tontine of tontines ?? []) {
    const [membersResult, paymentsResult, payoutsResult] = await Promise.all([
      supabase.from('members').select('id, name, position, created_at').eq('tontine_id', tontine.id),
      supabase.from('payments').select('member_id, week_index').eq('tontine_id', tontine.id),
      supabase.from('payouts').select('week_index').eq('tontine_id', tontine.id),
    ]);
    const queryError = [membersResult, paymentsResult, payoutsResult].find((result) => result.error)?.error;
    if (queryError) return response({ error: queryError.message }, 500);

    const due = getDueReminder(tontine, membersResult.data ?? [], payoutsResult.data ?? [], now);
    if (!due) continue;
    const unpaid = unpaidMembers(membersResult.data ?? [], paymentsResult.data ?? [], due.weekIndex);
    const subscriptionsByMember = groupSubscriptions(
      await getSubscriptions(supabase, tontine.id, unpaid.map((member) => member.id)),
    );
    for (const member of unpaid) {
      const subscriptions = subscriptionsByMember.get(member.id) ?? [];
      if (subscriptions.length === 0) continue;
      const claimed = await claimNotification(
        (row) => supabase.from('notification_log').insert(row),
        {
          tontine_id: tontine.id,
          week_index: due.weekIndex,
          notification_type: due.type,
          member_id: member.id,
        },
      );
      if (!claimed) continue;
      const body = reminderBody(tontine, due.weekIndex, due.type, due.config);
      const failures = await sendToSubscriptions(supabase, subscriptions, {
        title: tontine.name,
        body,
        url: `/t/${tontine.slug}/semaine?s=${due.weekIndex}`,
      });
      sent.push({ member_id: member.id, type: due.type, failures });
    }
  }

  return response({ sent: sent.length, results: sent });
}

function response(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
