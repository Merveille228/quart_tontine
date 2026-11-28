begin;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

alter table public.tontines
  add column if not exists push_enabled boolean not null default false,
  add column if not exists reminder_days smallint[] not null default array[3, 5]::smallint[],
  add column if not exists reminder_hour smallint not null default 9;

alter table public.tontines
  add constraint tontines_reminder_days_check
    check (reminder_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  add constraint tontines_reminder_hour_check
    check (reminder_hour between 0 and 23);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tontine_id uuid not null references public.tontines (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) between 1 and 2048),
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth text not null check (char_length(auth) between 16 and 100),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index push_subscriptions_tontine_member_idx
  on public.push_subscriptions (tontine_id, member_id);

alter table public.push_subscriptions enable row level security;
alter table public.push_subscriptions force row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant all on public.push_subscriptions to service_role;

create table public.push_subscription_targets (
  subscription_id uuid not null references public.push_subscriptions (id) on delete cascade,
  tontine_id uuid not null references public.tontines (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (subscription_id, tontine_id, member_id)
);

create index push_subscription_targets_member_idx
  on public.push_subscription_targets (tontine_id, member_id);

alter table public.push_subscription_targets enable row level security;
alter table public.push_subscription_targets force row level security;
revoke all on public.push_subscription_targets from public, anon, authenticated;
grant all on public.push_subscription_targets to service_role;

create table public.notification_log (
  id bigint generated always as identity primary key,
  tontine_id uuid not null references public.tontines (id) on delete cascade,
  week_index integer not null check (week_index >= 0),
  notification_type text not null check (
    notification_type in (
      'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
      'manual_reminder', 'payout', 'payment'
    )
  ),
  member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (tontine_id, week_index, notification_type, member_id)
);

alter table public.notification_log enable row level security;
alter table public.notification_log force row level security;
revoke all on public.notification_log from public, anon, authenticated;
grant all on public.notification_log to service_role;
grant usage, select on sequence public.notification_log_id_seq to service_role;

create or replace function public.register_push(
  p_slug text,
  p_member_id uuid,
  p_subscription jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tontine_id uuid;
  v_subscription_id uuid;
  v_endpoint text;
  v_p256dh text;
  v_auth text;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{8,32}$' or p_member_id is null
     or jsonb_typeof(p_subscription) <> 'object' then
    raise exception 'Souscription invalide.';
  end if;

  v_endpoint := p_subscription ->> 'endpoint';
  v_p256dh := p_subscription #>> '{keys,p256dh}';
  v_auth := p_subscription #>> '{keys,auth}';

  if v_endpoint is null or v_endpoint !~ '^https://[^[:space:]]+$'
     or char_length(v_endpoint) > 2048
     or v_p256dh is null or v_p256dh !~ '^[A-Za-z0-9_-]{80,100}$'
     or v_auth is null or v_auth !~ '^[A-Za-z0-9_-]{16,100}$' then
    raise exception 'Souscription invalide.';
  end if;

  select t.id into v_tontine_id
  from public.tontines as t
  join public.members as m on m.tontine_id = t.id
  where t.slug = p_slug and m.id = p_member_id;

  if v_tontine_id is null then
    raise exception 'Membre introuvable.';
  end if;

  insert into public.push_subscriptions (tontine_id, member_id, endpoint, p256dh, auth, last_seen_at)
  values (v_tontine_id, p_member_id, v_endpoint, v_p256dh, v_auth, now())
  on conflict (endpoint) do update
  set tontine_id = excluded.tontine_id,
      member_id = excluded.member_id,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      last_seen_at = now()
  returning id into v_subscription_id;

  insert into public.push_subscription_targets (subscription_id, tontine_id, member_id)
  values (v_subscription_id, v_tontine_id, p_member_id)
  on conflict do nothing;
end;
$$;

create or replace function public.unregister_push(
  p_slug text,
  p_member_id uuid,
  p_endpoint text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tontine_id uuid;
  v_subscription_id uuid;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{8,32}$'
     or p_member_id is null or p_endpoint is null
     or p_endpoint !~ '^https://[^[:space:]]+$'
     or char_length(p_endpoint) > 2048 then
    raise exception 'Souscription invalide.';
  end if;

  select t.id into v_tontine_id
  from public.tontines as t
  join public.members as m on m.tontine_id = t.id
  where t.slug = p_slug and m.id = p_member_id;

  if v_tontine_id is null then
    raise exception 'Membre introuvable.';
  end if;

  select ps.id into v_subscription_id
  from public.push_subscriptions as ps
  join public.push_subscription_targets as target on target.subscription_id = ps.id
  where target.tontine_id = v_tontine_id
    and target.member_id = p_member_id
    and ps.endpoint = p_endpoint;
  if v_subscription_id is null then
    return false;
  end if;

  delete from public.push_subscription_targets
  where subscription_id = v_subscription_id
    and tontine_id = v_tontine_id
    and member_id = p_member_id;

  if not exists (
    select 1 from public.push_subscription_targets
    where subscription_id = v_subscription_id
  ) then
    delete from public.push_subscriptions where id = v_subscription_id;
    return true;
  end if;
  return false;
end;
$$;

revoke all on function public.register_push(text, uuid, jsonb) from public;
revoke all on function public.unregister_push(text, uuid, text) from public;
grant execute on function public.register_push(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.unregister_push(text, uuid, text) to anon, authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'cauris-send-reminders') then
    perform cron.unschedule('cauris-send-reminders');
  end if;
end;
$$;

select cron.schedule(
  'cauris-send-reminders',
  '0 * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'cauris_project_url')
        || '/functions/v1/send-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cauris_push_cron_secret')
      ),
      body := '{}'::jsonb
    );
  $job$
);

commit;
