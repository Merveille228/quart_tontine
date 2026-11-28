begin;

do $$
declare
  table_name text;
  table_oid regclass;
  constraint_name text;
begin
  foreach table_name in array array[
    'members',
    'payments',
    'payouts',
    'push_subscriptions',
    'notification_log',
    'push_subscription_targets'
  ]
  loop
    table_oid := to_regclass(format('public.%I', table_name));
    if table_oid is null then
      if table_name in ('members', 'payments', 'payouts') then
        raise exception 'Required table public.% is missing.', table_name;
      end if;
      continue;
    end if;

    for constraint_name in
      select constraint_row.conname
      from pg_constraint as constraint_row
      where constraint_row.conrelid = table_oid
        and constraint_row.contype = 'f'
        and constraint_row.confrelid = 'public.tontines'::regclass
        and constraint_row.conkey = array[
          (select attribute.attnum
           from pg_attribute as attribute
           where attribute.attrelid = table_oid
             and attribute.attname = 'tontine_id'
             and not attribute.attisdropped)
        ]::smallint[]
    loop
      execute format('alter table %s drop constraint %I', table_oid, constraint_name);
    end loop;

    execute format(
      'alter table %s add constraint %I foreign key (tontine_id) references public.tontines (id) on delete cascade',
      table_oid,
      table_name || '_tontine_cascade_fkey'
    );
  end loop;
end;
$$;

revoke delete on public.tontines from anon, authenticated;

create or replace function public.delete_tontine(p_tontine_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid;
begin
  select admin_id
    into v_admin_id
  from public.tontines
  where id = p_tontine_id
  for update;

  if not found then
    raise exception 'Tontine introuvable.';
  end if;

  if auth.uid() is null or auth.uid() <> v_admin_id then
    raise exception 'Suppression refusée : vous devez être l’organisateur de cette tontine.'
      using errcode = '42501';
  end if;

  delete from public.tontines where id = p_tontine_id;
end;
$$;

revoke all on function public.delete_tontine(uuid) from public, anon, authenticated;
grant execute on function public.delete_tontine(uuid) to authenticated;

commit;
