-- Cauris — schéma initial
-- À coller tel quel dans le SQL Editor de Supabase.
-- La clé service_role ne doit jamais être utilisée par le client.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.tontines (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]{8,32}$'),
  admin_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  amount integer not null check (amount > 0 and amount <= 100000000),
  currency text not null default 'FCFA' check (char_length(currency) between 1 and 8),
  start_date date not null,
  week_end_day smallint not null check (week_end_day between 1 and 7),
  deadline_day_offset smallint not null default 1 check (deadline_day_offset between 0 and 6),
  deadline_time time not null default '12:00',
  join_open boolean not null default true,
  created_at timestamptz not null default now()
);

comment on column public.tontines.week_end_day is '1 = lundi … 7 = dimanche';
comment on column public.tontines.deadline_day_offset is 'Jours après la fin de semaine pour la remise. 1 = le lendemain.';
comment on column public.tontines.slug is 'Lien de partage non devinable. La lecture est publique : le slug est le secret du groupe.';

create table public.members (
  id uuid primary key default gen_random_uuid(),
  tontine_id uuid not null references public.tontines (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  position integer check (position is null or position > 0),
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  tontine_id uuid not null references public.tontines (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  week_index integer not null check (week_index >= 0),
  paid_at timestamptz not null default now(),
  unique (member_id, week_index)
);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  tontine_id uuid not null references public.tontines (id) on delete cascade,
  week_index integer not null check (week_index >= 0),
  paid_at timestamptz not null default now(),
  unique (tontine_id, week_index)
);

create index tontines_admin_id_idx on public.tontines (admin_id);
create index members_tontine_id_idx on public.members (tontine_id);
create index members_tontine_name_idx on public.members (tontine_id, lower(name));
create index payments_tontine_id_idx on public.payments (tontine_id);
create index payments_tontine_week_idx on public.payments (tontine_id, week_index);
create index payouts_tontine_id_idx on public.payouts (tontine_id);
create index payouts_tontine_week_idx on public.payouts (tontine_id, week_index);

-- ---------------------------------------------------------------------------
-- Droits. RLS restreint ensuite chaque ligne.
-- ---------------------------------------------------------------------------

revoke all on public.tontines from anon, authenticated;
revoke all on public.members from anon, authenticated;
revoke all on public.payments from anon, authenticated;
revoke all on public.payouts from anon, authenticated;

grant select on public.tontines, public.members, public.payments, public.payouts to anon, authenticated;
grant insert, update, delete on public.tontines, public.members, public.payments, public.payouts to authenticated;

alter table public.tontines enable row level security;
alter table public.members enable row level security;
alter table public.payments enable row level security;
alter table public.payouts enable row level security;

alter table public.tontines force row level security;
alter table public.members force row level security;
alter table public.payments force row level security;
alter table public.payouts force row level security;

-- Lecture publique : les membres n'ont pas de compte.
create policy tontines_read on public.tontines
  for select to anon, authenticated
  using (true);

create policy members_read on public.members
  for select to anon, authenticated
  using (true);

create policy payments_read on public.payments
  for select to anon, authenticated
  using (true);

create policy payouts_read on public.payouts
  for select to anon, authenticated
  using (true);

-- Écriture réservée à l'admin de la tontine. Aucune policy d'écriture pour anon.
create policy tontines_admin_write on public.tontines
  for all to authenticated
  using (admin_id = auth.uid())
  with check (admin_id = auth.uid());

create policy members_admin_write on public.members
  for all to authenticated
  using (
    exists (
      select 1 from public.tontines t
      where t.id = members.tontine_id and t.admin_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.tontines t
      where t.id = members.tontine_id and t.admin_id = auth.uid()
    )
  );

create policy payments_admin_write on public.payments
  for all to authenticated
  using (
    exists (
      select 1 from public.tontines t
      where t.id = payments.tontine_id and t.admin_id = auth.uid()
    )
    and exists (
      select 1 from public.members m
      where m.id = payments.member_id and m.tontine_id = payments.tontine_id
    )
  )
  with check (
    exists (
      select 1 from public.tontines t
      where t.id = payments.tontine_id and t.admin_id = auth.uid()
    )
    and exists (
      select 1 from public.members m
      where m.id = payments.member_id and m.tontine_id = payments.tontine_id
    )
  );

create policy payouts_admin_write on public.payouts
  for all to authenticated
  using (
    exists (
      select 1 from public.tontines t
      where t.id = payouts.tontine_id and t.admin_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.tontines t
      where t.id = payouts.tontine_id and t.admin_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Inscription d'un membre sans compte.
-- Un nom déjà présent est renvoyé tel quel, même si les inscriptions sont fermées,
-- pour qu'un téléphone neuf retrouve la personne. Un nouveau nom exige join_open.
-- ---------------------------------------------------------------------------

create or replace function public.join_tontine(slug text, member_name text)
returns public.members
language plpgsql
security definer
set search_path = public
as $$
declare
  tontine public.tontines;
  cleaned text;
  existing public.members;
  created public.members;
  max_members integer := 80;
begin
  cleaned := trim(regexp_replace(member_name, '\s+', ' ', 'g'));

  if cleaned is null
     or char_length(cleaned) < 1
     or char_length(cleaned) > 40
     or cleaned ~ '[[:cntrl:]]' then
    raise exception 'Nom invalide (1 à 40 caractères).';
  end if;

  select * into tontine
  from public.tontines
  where tontines.slug = join_tontine.slug;

  if not found then
    raise exception 'Tontine introuvable.';
  end if;

  select * into existing
  from public.members
  where tontine_id = tontine.id
    and lower(name) = lower(cleaned)
  limit 1;

  if found then
    return existing;
  end if;

  if not tontine.join_open then
    raise exception 'Les inscriptions sont fermées.';
  end if;

  if (select count(*) from public.members where tontine_id = tontine.id) >= max_members then
    raise exception 'Nombre maximum de membres atteint.';
  end if;

  insert into public.members (tontine_id, name)
  values (tontine.id, cleaned)
  returning * into created;

  return created;
end;
$$;

revoke all on function public.join_tontine(text, text) from public, anon, authenticated;
grant execute on function public.join_tontine(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

alter table public.tontines replica identity full;
alter table public.members replica identity full;
alter table public.payments replica identity full;
alter table public.payouts replica identity full;

commit;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tontines'
  ) then
    alter publication supabase_realtime add table public.tontines;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'members'
  ) then
    alter publication supabase_realtime add table public.members;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'payments'
  ) then
    alter publication supabase_realtime add table public.payments;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'payouts'
  ) then
    alter publication supabase_realtime add table public.payouts;
  end if;
end $$;
