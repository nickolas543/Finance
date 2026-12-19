-- Metas de ahorro: dinero que sigue en las cuentas, pero apartado para algo.

create table goals (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  name text not null, target_cents bigint not null check (target_cents > 0),
  initial_cents bigint not null default 0 check (initial_cents >= 0), due_date date
);

-- Un aporte por fila y no un total en la meta: así dos equipos pueden aportar sin pisarse.
-- Negativo = dinero que se sacó de la meta.
create table goal_deposits (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  goal_id uuid not null, amount_cents bigint not null check (amount_cents <> 0), date date not null
);

create trigger goals_synced before insert or update on goals for each row execute function touch_synced_at();
create trigger goal_deposits_synced before insert or update on goal_deposits for each row execute function touch_synced_at();
create index goals_sync_idx on goals (household_id, synced_at);
create index goal_deposits_sync_idx on goal_deposits (household_id, synced_at);
alter table goals enable row level security;
alter table goal_deposits enable row level security;
create policy goals_read on goals for select using (is_member(household_id));
create policy goals_write on goals for all using (can_write(household_id)) with check (can_write(household_id));
create policy goal_deposits_read on goal_deposits for select using (is_member(household_id));
create policy goal_deposits_write on goal_deposits for all using (can_write(household_id)) with check (can_write(household_id));
grant select, insert, update, delete on goals, goal_deposits to authenticated;
