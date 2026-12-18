-- Finanzas Claras: esquema, seguridad por hogar y sincronización.

create table households (
  id uuid primary key,
  name text not null default 'Mi casa',
  currency text not null default 'PEN',
  created_at timestamptz not null default now()
);

create table household_members (
  household_id uuid not null references households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'viewer')),
  primary key (household_id, user_id)
);

-- ¿El usuario actual pertenece al hogar? (security definer evita recursión con RLS)
create function is_member(h uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members where household_id = h and user_id = auth.uid())
$$;

create function is_owner(h uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members where household_id = h and user_id = auth.uid() and role = 'owner')
$$;

alter table households enable row level security;
alter table household_members enable row level security;
create policy households_read on households for select using (is_member(id));
create policy members_read on household_members for select using (user_id = auth.uid() or is_owner(household_id));

-- Devuelve el hogar del usuario; si no tiene, lo crea con el id local del equipo.
create function join_or_create_household(local_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select household_id into h from household_members where user_id = auth.uid() order by role = 'owner' desc limit 1;
  if h is not null then return h; end if;
  insert into households (id) values (local_id) on conflict (id) do nothing;
  if exists (select 1 from household_members where household_id = local_id) then
    raise exception 'household already taken';
  end if;
  insert into household_members (household_id, user_id, role) values (local_id, auth.uid(), 'owner');
  return local_id;
end $$;

-- Columnas comunes de todas las tablas de datos.
-- updated_at la pone el equipo (decide conflictos); synced_at la pone el servidor (decide qué bajar).
create table categories (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  name text not null, icon text not null, color text not null, kind text not null check (kind in ('income', 'expense')),
  keywords text[] not null default '{}', system text
);

create table accounts (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  name text not null, type text not null, initial_cents bigint not null default 0
);

create table movements (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  kind text not null check (kind in ('income', 'expense')), amount_cents bigint not null check (amount_cents > 0),
  date date not null, category_id uuid not null, account_id uuid not null, description text not null default '',
  raw_text text, source text not null, debt_payment_id uuid, bill_id uuid
);

create table debts (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  counterparty text not null, direction text not null check (direction in ('i_owe', 'owed_to_me')),
  original_cents bigint not null, interest_pct numeric, start_date date not null, due_date date, installments int
);

create table debt_payments (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  debt_id uuid not null, amount_cents bigint not null, date date not null, account_id uuid not null
);

create table bills (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  concept text not null, amount_cents bigint not null, category_id uuid not null, due_date date not null,
  recurrence text not null, anchor_day int not null, remind_days int[] not null default '{3,1,0}',
  status text not null check (status in ('pending', 'paid'))
);

create table push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid not null references households(id) on delete cascade,
  p256dh text not null, auth text not null,
  created_at timestamptz not null default now()
);

-- synced_at siempre lo pone el servidor.
create function touch_synced_at() returns trigger language plpgsql as $$
begin new.synced_at := clock_timestamp(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['categories', 'accounts', 'movements', 'debts', 'debt_payments', 'bills'] loop
    execute format('create trigger %1$s_synced before insert or update on %1$s for each row execute function touch_synced_at()', t);
    execute format('create index %1$s_sync_idx on %1$s (household_id, synced_at)', t);
    execute format('alter table %1$s enable row level security', t);
    execute format($p$create policy "%1$s_read" on %1$s for select using (is_member(household_id))$p$, t);
    execute format($p$create policy "%1$s_write" on %1$s for all using (is_owner(household_id)) with check (is_owner(household_id))$p$, t);
  end loop;
end $$;

alter table push_subscriptions enable row level security;
create policy push_own on push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid() and is_member(household_id));
