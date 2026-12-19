-- Cuentas con saldo: cuál es la principal y los pases de dinero entre ellas.

-- La principal es la que tiene la marca más reciente; así cambiarla toca una sola fila.
alter table accounts add column main_at timestamptz;

-- Tabla propia y no un movimiento: pasar dinero no es gasto ni ingreso.
create table transfers (
  id uuid primary key, household_id uuid not null references households(id) on delete cascade,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, synced_at timestamptz not null default now(),
  from_account_id uuid not null, to_account_id uuid not null, amount_cents bigint not null check (amount_cents > 0), date date not null,
  check (from_account_id <> to_account_id)
);
create trigger transfers_synced before insert or update on transfers for each row execute function touch_synced_at();
create index transfers_sync_idx on transfers (household_id, synced_at);
alter table transfers enable row level security;
create policy transfers_read on transfers for select using (is_member(household_id));
create policy transfers_write on transfers for all using (can_write(household_id)) with check (can_write(household_id));
grant select, insert, update, delete on transfers to authenticated;
