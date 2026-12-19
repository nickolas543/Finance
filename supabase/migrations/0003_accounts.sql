-- Prueba gratis, códigos de activación y eliminación de cuenta.

alter table households
  add column trial_ends_at timestamptz not null default now() + interval '30 days',
  add column paid_until timestamptz;

-- Los hogares creados antes de esta versión (la familia del dueño) no vencen.
update households set paid_until = '2099-12-31T00:00:00Z';

-- ¿Puede escribir? Dueño del hogar con prueba o plan vigente. Leer se puede siempre.
create function can_write(h uuid) returns boolean language sql stable security definer set search_path = public as $$
  select is_owner(h) and exists (
    select 1 from households where id = h and greatest(trial_ends_at, coalesce(paid_until, trial_ends_at)) > now()
  )
$$;

do $$
declare t text;
begin
  foreach t in array array['categories', 'accounts', 'movements', 'debts', 'debt_payments', 'bills'] loop
    execute format('drop policy "%1$s_write" on %1$s', t);
    execute format($p$create policy "%1$s_write" on %1$s for all using (can_write(household_id)) with check (can_write(household_id))$p$, t);
  end loop;
end $$;

-- Solo se guarda la huella del código: ni leyendo esta tabla se pueden usar.
create table activation_codes (
  code_hash text primary key,
  days int not null check (days > 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  household_id uuid references households(id) on delete set null
);
alter table activation_codes enable row level security; -- sin políticas: nadie la lee desde la app

create function hash_code(code text) returns text language sql immutable set search_path = pg_catalog as $$
  select encode(sha256(convert_to(regexp_replace(upper(code), '[^A-Z0-9]', '', 'g'), 'UTF8')), 'hex')
$$;

-- Canjea un código de un solo uso y devuelve la nueva fecha de vencimiento.
create function redeem_code(code text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare h uuid; d int; until timestamptz;
begin
  select household_id into h from household_members where user_id = auth.uid() and role = 'owner' limit 1;
  if h is null then raise exception 'not authenticated'; end if;
  update activation_codes set redeemed_at = now(), household_id = h
    where code_hash = hash_code(code) and redeemed_at is null returning days into d;
  if d is null then raise exception 'invalid_code'; end if;
  update households set paid_until = greatest(now(), trial_ends_at, coalesce(paid_until, now())) + make_interval(days => d)
    where id = h returning paid_until into until;
  return until;
end $$;

-- Borra para siempre la cuenta del usuario y los hogares de los que es dueño (con todos sus datos).
create function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from households where id in (select household_id from household_members where user_id = auth.uid() and role = 'owner');
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function redeem_code(text), delete_my_account(), hash_code(text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function redeem_code(text), delete_my_account(), hash_code(text) from anon;
    revoke all on table activation_codes from anon, authenticated;
  end if;
end $$;
grant execute on function redeem_code(text), delete_my_account() to authenticated;
