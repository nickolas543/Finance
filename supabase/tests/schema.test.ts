// @vitest-environment node
// Corre las migraciones reales en Postgres (PGlite) con un esquema `auth` mínimo como el de Supabase.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const sql = (f: string) => readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8')
const U1 = '11111111-1111-4111-8111-111111111111'
const U2 = '22222222-2222-4222-8222-222222222222'
const H1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const H2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create role anon;
    create role authenticated;
    grant usage on schema public, auth to authenticated, anon;
    insert into auth.users values ('${U1}'), ('${U2}');
  `)
  await db.exec(sql('./0001_init.sql'))
  // Igual que Supabase: los permisos por defecto existen antes de cada migración.
  await db.exec(`alter default privileges in schema public grant all on tables to authenticated, anon; grant all on all tables in schema public to authenticated, anon;`)
  await db.exec(sql('./0003_accounts.sql'))
  await db.exec(sql('./0004_budgets.sql'))
  await db.exec(sql('./0005_transfers.sql'))
  await db.exec(sql('./0006_goals.sql'))
  await db.exec(sql('./0007_dollars.sql'))
  await db.exec(sql('./0008_newest_wins.sql'))
}, 60_000)

afterAll(() => db.close())

/** Ejecuta como un usuario con sesión (rol authenticated). */
async function as<T>(user: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`)
  try {
    return await fn()
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`)
  }
}

const join = async (local: string) => (await db.query<{ h: string }>('select join_or_create_household($1) as h', [local])).rows[0].h

const category = (id: string, h: string) =>
  db.query(
    `insert into categories (id, household_id, created_at, updated_at, name, icon, color, kind)
     values ($1, $2, now(), now(), 'Comida', '🍲', '#000', 'expense')
     on conflict (id) do update set name = excluded.name, updated_at = excluded.updated_at`,
    [id, h],
  )

test('crea el hogar con el id local y lo devuelve en el siguiente ingreso', async () => {
  await as(U1, async () => {
    expect(await join(H1)).toBe(H1)
    expect(await join(H2)).toBe(H1)
  })
})

test('no deja tomar un hogar ajeno', async () => {
  await as(U2, async () => {
    await expect(join(H1)).rejects.toThrow(/household already taken/)
    expect(await join(H2)).toBe(H2)
  })
})

test('sin sesión no se puede crear hogar', async () => {
  await expect(join(H2)).rejects.toThrow(/not authenticated/)
})

test('cada usuario solo ve y escribe los datos de su hogar', async () => {
  const c1 = 'c1111111-1111-4111-8111-111111111111'
  await as(U1, async () => {
    await category(c1, H1)
    expect((await db.query('select id from categories')).rows).toHaveLength(1)
  })
  await as(U2, async () => {
    expect((await db.query('select id from categories')).rows).toHaveLength(0)
    expect((await db.query('select id from households')).rows).toEqual([{ id: H2 }])
    await expect(category('c2222222-2222-4222-8222-222222222222', H1)).rejects.toThrow(/row-level security/)
    // Reusar el id de una fila ajena no la pisa.
    await expect(category(c1, H2)).rejects.toThrow(/row-level security/)
  })
})

test('synced_at lo pone el servidor y avanza en cada cambio', async () => {
  const c = 'c3333333-3333-4333-8333-333333333333'
  await as(U1, async () => {
    await db.query(
      `insert into categories (id, household_id, created_at, updated_at, synced_at, name, icon, color, kind)
       values ($1, $2, now(), now(), '2000-01-01', 'Salud', '💊', '#000', 'expense')`,
      [c, H1],
    )
    const first = (await db.query<{ s: Date }>('select synced_at as s from categories where id = $1', [c])).rows[0].s
    expect(first.getFullYear()).toBeGreaterThan(2000)
    await db.query(`update categories set name = 'Salud y farmacia' where id = $1`, [c])
    const second = (await db.query<{ s: Date }>('select synced_at as s from categories where id = $1', [c])).rows[0].s
    expect(second.getTime()).toBeGreaterThan(first.getTime())
  })
})

test('un cambio más viejo no pisa a uno más nuevo', async () => {
  const c = 'c5555555-5555-4555-8555-555555555555'
  const save = (name: string, at: string) =>
    db.query(
      `insert into categories (id, household_id, created_at, updated_at, name, icon, color, kind)
       values ($1, $2, $4, $4, $3, 'x', '#000', 'expense')
       on conflict (id) do update set name = excluded.name, updated_at = excluded.updated_at`,
      [c, H1, name, at],
    )
  await as(U1, async () => {
    await save('original', '2026-01-01T09:00:00Z')
    await save('nuevo', '2026-01-01T11:00:00Z')
    await save('viejo', '2026-01-01T10:00:00Z')
    expect((await db.query('select name from categories where id = $1', [c])).rows).toEqual([{ name: 'nuevo' }])
  })
})

test('el presupuesto se guarda, se quita y no admite montos inválidos', async () => {
  const c = 'c4444444-4444-4444-8444-444444444444'
  const set = (cents: number | null) => db.query<{ b: number | null }>('update categories set budget_cents = $2 where id = $1 returning budget_cents::int as b', [c, cents])
  await as(U1, async () => {
    await category(c, H1)
    expect((await set(60000)).rows[0].b).toBe(60000)
    await category(c, H1) // una versión anterior de la app guarda la categoría sin enviar el límite
    expect((await db.query<{ b: number }>('select budget_cents::int as b from categories where id = $1', [c])).rows[0].b).toBe(60000)
    expect((await set(null)).rows[0].b).toBeNull()
    await expect(set(0)).rejects.toThrow(/check constraint/)
  })
})

test('los pases son de cada hogar y no admiten montos ni cuentas inválidas', async () => {
  const pass = (id: string, h: string, from: string, to: string, cents: number) =>
    db.query(
      `insert into transfers (id, household_id, created_at, updated_at, from_account_id, to_account_id, amount_cents, date)
       values ($1, $2, now(), now(), $3, $4, $5, '2026-12-19')`,
      [id, h, from, to, cents],
    )
  const id = 'd1111111-1111-4111-8111-111111111111'
  await as(U1, async () => {
    await pass(id, H1, U1, U2, 20000)
    await expect(pass(U1, H1, U1, U1, 100)).rejects.toThrow(/check constraint/)
    await expect(pass(U1, H1, U1, U2, 0)).rejects.toThrow(/check constraint/)
    expect((await db.query('select id from transfers')).rows).toEqual([{ id }])
  })
  await as(U2, async () => {
    expect((await db.query('select id from transfers')).rows).toEqual([])
    await expect(pass(U2, H1, U1, U2, 100)).rejects.toThrow(/row-level security/)
    await db.query('delete from transfers')
  })
  expect((await db.query('select id from transfers')).rows).toHaveLength(1)
})

test('las metas y sus aportes son de cada hogar y no admiten montos inválidos', async () => {
  const goal = (id: string, h: string, target: number, initial = 0) =>
    db.query(`insert into goals (id, household_id, created_at, updated_at, name, target_cents, initial_cents) values ($1, $2, now(), now(), 'Universidad', $3, $4)`, [id, h, target, initial])
  const deposit = (id: string, h: string, cents: number) =>
    db.query(`insert into goal_deposits (id, household_id, created_at, updated_at, goal_id, amount_cents, date) values ($1, $2, now(), now(), $3, $4, '2026-12-19')`, [id, h, U1, cents])
  await as(U1, async () => {
    await goal(U1, H1, 300000)
    await deposit(U1, H1, 10000)
    await deposit(U2, H1, -5000)
    await expect(goal(U2, H1, 0)).rejects.toThrow(/check constraint/)
    await expect(goal(U2, H1, 100, -1)).rejects.toThrow(/check constraint/)
    await expect(deposit(H1, H1, 0)).rejects.toThrow(/check constraint/)
  })
  await as(U2, async () => {
    for (const t of ['goals', 'goal_deposits']) {
      expect((await db.query(`select id from ${t}`)).rows).toEqual([])
      await db.query(`delete from ${t}`)
    }
    await expect(goal(H1, H1, 100)).rejects.toThrow(/row-level security/)
    await expect(deposit(H1, H1, 100)).rejects.toThrow(/row-level security/)
  })
  expect((await db.query('select id from goals')).rows).toHaveLength(1)
  expect((await db.query('select id from goal_deposits')).rows).toHaveLength(2)
})

test('las suscripciones push son de cada usuario y de su hogar', async () => {
  const row = (endpoint: string, user: string, h: string) =>
    db.query(`insert into push_subscriptions (endpoint, user_id, household_id, p256dh, auth) values ($1, $2, $3, 'p', 'a')`, [endpoint, user, h])
  await as(U1, async () => {
    await row('https://push/1', U1, H1)
    await expect(row('https://push/2', U1, H2)).rejects.toThrow(/row-level security/)
    await expect(row('https://push/3', U2, H1)).rejects.toThrow(/row-level security/)
  })
  await as(U2, async () => {
    expect((await db.query('select endpoint from push_subscriptions')).rows).toHaveLength(0)
  })
})

const movement = (id: string, h: string) =>
  db.query(
    `insert into movements (id, household_id, created_at, updated_at, kind, amount_cents, date, category_id, account_id, source)
     values ($1, $2, now(), now(), 'expense', 100, '2026-12-01', $1, $1, 'quick')`, [id, h])
const count = async (t: string) => Number((await db.query<{ n: number }>(`select count(*)::int as n from ${t}`)).rows[0].n)
const id = (n: number) => `d0000000-0000-4000-8000-${String(n).padStart(12, '0')}`

test('al vencer la prueba se puede leer pero no escribir; un código la reactiva una sola vez', async () => {
  await as(U1, () => movement(id(1), H1))
  await db.exec(`update households set trial_ends_at = now() - interval '1 day', paid_until = null;
    insert into activation_codes (code_hash, days) values (hash_code('ABCD-EFGH-JKLM'), 30);`)
  await as(U1, async () => {
    expect(await count('movements')).toBe(1)
    await expect(movement(id(2), H1)).rejects.toThrow(/row-level security/)
    await expect(db.query("select redeem_code('NO-EXISTE')")).rejects.toThrow(/invalid_code/)
    await db.query("select redeem_code(' abcd efgh jklm ')")
    await movement(id(2), H1)
  })
  await as(U2, async () => {
    await expect(db.query("select redeem_code('ABCD-EFGH-JKLM')")).rejects.toThrow(/invalid_code/)
  })
})

test('nadie puede ver los códigos ni alargar su propio plan', async () => {
  await as(U2, async () => {
    await expect(db.query('select * from activation_codes')).rejects.toThrow(/permission denied/)
    await db.query("update households set paid_until = '2099-01-01'")
    expect((await db.query('select paid_until from households')).rows).toEqual([{ paid_until: null }])
  })
})

test('eliminar la cuenta borra solo lo propio', async () => {
  await db.exec("update households set paid_until = now() + interval '1 day'")
  await as(U2, () => movement(id(3), H2))
  await as(U1, () => db.query('select delete_my_account()'))
  expect((await db.query('select id from auth.users')).rows).toEqual([{ id: U2 }])
  expect((await db.query('select id from households')).rows).toEqual([{ id: H2 }])
  expect((await db.query('select household_id from movements')).rows).toEqual([{ household_id: H2 }])
  expect((await db.query('select household_id from categories')).rows).toEqual([])
})

test('un movimiento guarda sus dólares y no admite montos inválidos', async () => {
  const m = (await db.query<{ id: string }>('select id from movements limit 1')).rows[0].id
  const set = (cents: number | null) => db.query<{ u: number | null }>('update movements set usd_cents = $2 where id = $1 returning usd_cents::int as u', [m, cents])
  expect((await set(2000)).rows[0].u).toBe(2000)
  expect((await set(null)).rows[0].u).toBeNull()
  await expect(set(0)).rejects.toThrow(/check constraint/)
})
