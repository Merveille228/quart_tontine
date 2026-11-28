import webpush from 'npm:web-push@3.6.7';

export function configureWebPush() {
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT');
  if (!publicKey || !privateKey || !subject) throw new Error('VAPID secrets are not configured.');
  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export async function getSubscriptions(supabase, tontineId, memberIds) {
  if (memberIds.length === 0) return [];
  const { data, error } = await supabase
    .from('push_subscription_targets')
    .select('member_id, subscription:push_subscriptions!inner(endpoint, p256dh, auth)')
    .eq('tontine_id', tontineId)
    .in('member_id', memberIds);
  if (error) throw error;
  return (data ?? []).map((row) => ({ member_id: row.member_id, ...row.subscription }));
}

export function groupSubscriptions(subscriptions) {
  const grouped = new Map();
  for (const subscription of subscriptions) {
    const entries = grouped.get(subscription.member_id) ?? [];
    entries.push(subscription);
    grouped.set(subscription.member_id, entries);
  }
  return grouped;
}

export async function sendToSubscriptions(supabase, subscriptions, payload) {
  let failures = 0;
  for (const subscription of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        JSON.stringify(payload),
      );
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        const { error: deleteError } = await supabase
          .from('push_subscriptions')
          .delete()
          .eq('endpoint', subscription.endpoint);
        if (deleteError) throw deleteError;
      } else {
        failures++;
      }
    }
  }
  return failures;
}
