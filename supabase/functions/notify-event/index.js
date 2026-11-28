import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  claimNotification,
  formatAmount,
  getCurrentReminderWeek,
  localParts,
  reminderBody,
  unpaidMembers,
} from '../_shared/reminders.js';
import { configureWebPush, getSubscriptions, groupSubscriptions, sendToSubscriptions } from '../_shared/push.js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request) => {
  try {
    return await handleRequest(request);
  } catch (error) {
    console.error('notify-event failed', error?.message ?? 'unknown error');
    return response({ error: 'Notification event failed' }, 500);
  }
});

async function handleRequest(request) {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response({ error: 'Method not allowed' }, 405);

  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return response({ error: 'Unauthorized' }, 401);

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL'),
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { data: userData, error: authError } = await supabase.auth.getUser(authorization.slice(7));
  if (authError || !userData.user) return response({ error: 'Unauthorized' }, 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return response({ error: 'Invalid JSON body' }, 400);
  }
  if (!['payout', 'payment', 'manual-reminder', 'test'].includes(body.event)
    || typeof body.slug !== 'string'
    || !/^[a-z0-9]{8,32}$/.test(body.slug)) {
    return response({ error: 'Invalid event' }, 400);
  }

  const { data: tontine, error: tontineError } = await supabase
    .from('tontines')
    .select('id, slug, name, admin_id, amount, currency, start_date, week_end_day, deadline_day_offset, deadline_time, push_enabled, reminder_days, reminder_hour')
    .eq('slug', body.slug)
    .maybeSingle();
  if (tontineError) return response({ error: tontineError.message }, 500);
  if (!tontine) return response({ sent: 0, reason: 'Tontine no longer exists' });
  if (tontine.admin_id !== userData.user.id) return response({ error: 'Forbidden' }, 403);
  if (!tontine.push_enabled && body.event !== 'test') return response({ error: 'Push notifications are disabled' }, 409);

  configureWebPush();
  const [membersResult, paymentsResult, payoutsResult] = await Promise.all([
    supabase.from('members').select('id, name, position, created_at').eq('tontine_id', tontine.id),
    supabase.from('payments').select('member_id, week_index').eq('tontine_id', tontine.id),
    supabase.from('payouts').select('week_index').eq('tontine_id', tontine.id),
  ]);
  const queryError = [membersResult, paymentsResult, payoutsResult].find((result) => result.error)?.error;
  if (queryError) return response({ error: queryError.message }, 500);

  const members = membersResult.data ?? [];
  const ordered = members
    .filter((member) => member.position != null)
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  const now = new Date();
  const week = getCurrentReminderWeek(tontine, members, payoutsResult.data ?? [], now);
  if (body.event === 'test') {
    if (typeof body.memberId !== 'string') return response({ error: 'Member required' }, 400);
    const target = members.find((member) => member.id === body.memberId);
    if (!target) return response({ error: 'Member not found' }, 404);
    const testWeekIndex = ordered.length === 0
      ? 0
      : Math.max(0, Math.min(Number.isInteger(body.weekIndex) ? body.weekIndex : week?.weekIndex ?? 0, ordered.length - 1));
    const result = await sendToMember(supabase, tontine, target, {
      title: 'Notification de test',
      body: `Les notifications de ${tontine.name} fonctionnent.`,
      url: `/t/${tontine.slug}/semaine?s=${testWeekIndex}`,
    });
    return response({ sent: result.sent, failures: result.failures });
  }

  const weekIndex = Number.isInteger(body.weekIndex) ? body.weekIndex : week?.weekIndex;
  if (weekIndex == null || weekIndex < 0 || weekIndex >= ordered.length) {
    return response({ error: 'Invalid week' }, 400);
  }

  if (body.event === 'manual-reminder') {
    if (!week) return response({ sent: 0, reason: 'No current week' });
    const unpaid = unpaidMembers(members, paymentsResult.data ?? [], week.weekIndex);
    const subscriptions = await getSubscriptions(supabase, tontine.id, unpaid.map((member) => member.id));
    const grouped = groupSubscriptions(subscriptions);
    let sent = 0;
    for (const member of unpaid) {
      const targets = grouped.get(member.id) ?? [];
      if (targets.length === 0) continue;
      const claimed = await claimNotification(
        (row) => supabase.from('notification_log').insert(row),
        {
          tontine_id: tontine.id,
          week_index: week.weekIndex,
          notification_type: 'manual_reminder',
          member_id: member.id,
        },
      );
      if (!claimed) continue;
      await sendToSubscriptions(supabase, targets, {
        title: tontine.name,
        body: reminderBody(
          tontine,
          week.weekIndex,
          localParts(now).weekday === 5 ? 'friday' : 'wednesday',
          week.config,
        ),
        url: `/t/${tontine.slug}/semaine?s=${week.weekIndex}`,
      });
      sent++;
    }
    return response({ sent });
  }

  if (body.event === 'payment') {
    if (typeof body.memberId !== 'string') return response({ error: 'Member required' }, 400);
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .select('id')
      .eq('tontine_id', tontine.id)
      .eq('member_id', body.memberId)
      .eq('week_index', weekIndex)
      .maybeSingle();
    if (paymentError) return response({ error: paymentError.message }, 500);
    if (!payment) return response({ error: 'Payment not recorded' }, 409);
    const member = ordered.find((entry) => entry.id === body.memberId);
    if (!member) return response({ error: 'Member not found' }, 404);
    const result = await sendLogged(
      supabase,
      tontine,
      member,
      weekIndex,
      'payment',
      {
        title: tontine.name,
        body: `Ta cotisation de la semaine ${weekIndex + 1} est bien enregistrée.`,
        url: `/t/${tontine.slug}/semaine?s=${weekIndex}`,
      },
    );
    return response(result);
  }

  const { data: payout, error: payoutError } = await supabase
    .from('payouts')
    .select('id')
    .eq('tontine_id', tontine.id)
    .eq('week_index', weekIndex)
    .maybeSingle();
  if (payoutError) return response({ error: payoutError.message }, 500);
  if (!payout) return response({ error: 'Payout not recorded' }, 409);
  const beneficiary = ordered[weekIndex];
  const recipients = await getSubscriptions(supabase, tontine.id, members.map((member) => member.id));
  const grouped = groupSubscriptions(recipients);
  const bodyText = `${beneficiary.name} a reçu la cagnotte de la semaine ${weekIndex + 1} (${formatAmount(tontine.amount * ordered.length, tontine.currency)}).`;
  let sent = 0;
  for (const member of members) {
    const targets = grouped.get(member.id) ?? [];
    if (targets.length === 0) continue;
    const result = await sendLogged(supabase, tontine, member, weekIndex, 'payout', {
      title: tontine.name,
      body: bodyText,
      url: `/t/${tontine.slug}/semaine?s=${weekIndex}`,
    }, targets);
    if (result.sent) sent++;
  }
  return response({ sent });
}

async function sendLogged(supabase, tontine, member, weekIndex, type, payload, subscriptions = null) {
  const targets = subscriptions ?? await getSubscriptions(supabase, tontine.id, [member.id]);
  if (targets.length === 0) return { sent: false, failures: 0 };
  const claimed = await claimNotification(
    (row) => supabase.from('notification_log').insert(row),
    {
      tontine_id: tontine.id,
      week_index: weekIndex,
      notification_type: type,
      member_id: member.id,
    },
  );
  if (!claimed) return { sent: false, failures: 0 };
  const failures = await sendToSubscriptions(supabase, targets, payload);
  return { sent: true, failures };
}

async function sendToMember(supabase, tontine, member, payload) {
  const subscriptions = await getSubscriptions(supabase, tontine.id, [member.id]);
  if (subscriptions.length === 0) return { sent: false, failures: 0 };
  const failures = await sendToSubscriptions(supabase, subscriptions, payload);
  return { sent: true, failures };
}

function response(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
