import { FinanzasDB } from './db'
import { createRepo } from './repo'
import { adoptHousehold, createSync, dedupeCategories, fromRemote, mergeRemote, toRemote, type RemoteStore } from './sync'
import type { Account, Category, Goal, GoalDeposit, Movement, Transfer } from '../domain/types'

const ent = (id: string, updatedAt: string, extra: object = {}) => ({
  id, householdId: 'h1', createdAt: '2026-01-01T00:00:00.000Z', updatedAt, deletedAt: null, ...extra,
})
const loc = (id: string, updatedAt: string, dirty: 0 | 1) => ({ ...ent(id, updatedAt), dirty })

describe('mergeRemote', () => {
  test('remoto más nuevo reemplaza local limpio', () =>
    expect(mergeRemote([loc('a', '2026-01-01T10:00:00.000Z', 0)], [ent('a', '2026-01-01T11:00:00.000Z')]).upserts).toHaveLength(1))
  test('local sucio más nuevo no se pisa', () =>
    expect(mergeRemote([loc('a', '2026-01-01T12:00:00.000Z', 1)], [ent('a', '2026-01-01T11:00:00.000Z')])).toEqual({ upserts: [], skipped: 1 }))
  test('local sucio más viejo pierde', () =>
    expect(mergeRemote([loc('a', '2026-01-01T10:00:00.000Z', 1)], [ent('a', '2026-01-01T11:00:00.000Z')]).upserts).toHaveLength(1))
  test('fila remota nueva se agrega', () => expect(mergeRemote([], [ent('b', '2026-01-01T09:00:00.000Z')]).upserts[0].id).toBe('b'))
  test('borrado remoto se respeta', () => {
    const r = mergeRemote([loc('a', '2026-01-01T10:00:00.000Z', 0)], [ent('a', '2026-01-01T11:00:00.000Z', { deletedAt: '2026-01-01T11:00:00.000Z' })])
    expect(r.upserts[0].deletedAt).not.toBeNull()
  })
})

test('toRemote / fromRemote convierten nombres y fechas', () => {
  const m = { ...ent('a', '2026-01-01T10:00:00.000Z'), amountCents: 500, debtPaymentId: null, dirty: 1 }
  expect(toRemote(m)).toEqual({ id: 'a', household_id: 'h1', created_at: m.createdAt, updated_at: m.updatedAt, deleted_at: null, amount_cents: 500, debt_payment_id: null })
  expect(fromRemote({ id: 'a', updated_at: '2026-01-01T10:00:00+00:00', synced_at: 'x', remind_days: [3, 1] })).toEqual({
    id: 'a', updatedAt: '2026-01-01T10:00:00.000Z', remindDays: [3, 1],
  })
})

function fakeRemote() {
  const tables = new Map<string, Map<string, Record<string, unknown>>>()
  let clock = 0
  const store: RemoteStore & { tables: typeof tables; fail: boolean } = {
    tables,
    fail: false,
    async upsert(table, rows) {
      if (store.fail) throw new Error('offline')
      const t = tables.get(table) ?? new Map()
      tables.set(table, t)
      // Igual que el servidor (0008_newest_wins.sql): lo más viejo se ignora.
      for (const r of rows) if (!((t.get(r.id as string)?.updated_at as string) > (r.updated_at as string))) t.set(r.id as string, { ...r, synced_at: new Date(Date.UTC(2026, 0, 1, 0, 0, ++clock)).toISOString() })
    },
    async pullSince(table, householdId, since) {
      if (store.fail) throw new Error('offline')
      return [...(tables.get(table)?.values() ?? [])]
        .filter(r => r.household_id === householdId && (!since || (r.synced_at as string) > since))
        .sort((a, b) => (a.synced_at as string).localeCompare(b.synced_at as string))
    },
  }
  return store
}

async function device(name: string, hid = 'h1', clock = () => new Date().toISOString()) {
  const db = new FinanzasDB(`${name}-${Math.random()}`)
  const repo = createRepo(db, clock)
  await repo.ensureSeed(hid)
  return { db, repo }
}

test('syncOnce sube lo pendiente, limpia dirty y otro equipo lo baja', async () => {
  const remote = fakeRemote()
  const a = await device('a')
  const sa = createSync(a.db, remote)
  const r1 = await sa.syncOnce()
  expect(r1.pushed).toBe(13) // 12 categorías + 1 cuenta
  expect(await a.db.categories.where('dirty').equals(1).count()).toBe(0)

  const cats = await a.repo.all<Category>('categories')
  await a.repo.saveQuickEntry({ kind: 'expense', amountCents: 5000, categoryId: cats[0].id, description: 'x', date: '2026-12-17' }, 'x 50')
  await sa.syncOnce()

  const b = { db: new FinanzasDB(`b-${Math.random()}`) }
  await b.db.meta.put({ key: 'householdId', value: 'h1' })
  const r2 = await createSync(b.db, remote).syncOnce()
  expect(r2.pulled).toBe(14)
  expect(await b.db.movements.toArray()).toMatchObject([{ amountCents: 5000, dirty: 0 }])
})

test('sin red no pierde cambios', async () => {
  const remote = fakeRemote()
  remote.fail = true
  const a = await device('a')
  await expect(createSync(a.db, remote).syncOnce()).rejects.toThrow('offline')
  expect(await a.db.categories.where('dirty').equals(1).count()).toBe(12)
})

test('un cambio hecho mientras se sube sigue pendiente', async () => {
  const remote = fakeRemote()
  const a = await device('a')
  const original = remote.upsert
  remote.upsert = async (t, rows) => {
    await original(t, rows)
    if (t === 'categories') await a.db.categories.update(rows[0].id as string, { name: 'Cambiado', updatedAt: '2099-01-01T00:00:00.000Z', dirty: 1 })
  }
  await createSync(a.db, remote).syncOnce()
  expect(await a.db.categories.where('dirty').equals(1).count()).toBe(1)
})

test('dos equipos cambian lo mismo y uno estaba sin internet: los dos terminan con el más reciente', async () => {
  const remote = fakeRemote()
  let now = '2026-01-01T09:00:00.000Z'
  const [a, b] = [await device('a', 'h1', () => now), await device('b', 'h1', () => now)]
  const [sa, sb] = [createSync(a.db, remote), createSync(b.db, remote)]
  const names = async () => [(await a.repo.all<Goal>('goals'))[0].name, (await b.repo.all<Goal>('goals'))[0].name]
  const g = await a.repo.put<Goal>('goals', { name: 'original', targetCents: 300000, initialCents: 0, dueDate: null })
  await sa.syncOnce(); await sb.syncOnce()
  now = '2026-01-01T10:00:00.000Z'
  await a.repo.put<Goal>('goals', { ...g, name: 'viejo' })
  now = '2026-01-01T11:00:00.000Z'
  await b.repo.put<Goal>('goals', { ...g, name: 'nuevo' })
  await sb.syncOnce(); await sa.syncOnce(); await sb.syncOnce()
  expect(await names()).toEqual(['nuevo', 'nuevo'])
  // Aunque el otro equipo tenga el reloj adelantado, se puede corregir y borrar.
  now = '2026-01-01T08:00:00.000Z'
  await a.repo.put<Goal>('goals', { ...g, name: 'corregido' })
  await sa.syncOnce(); await sb.syncOnce()
  expect(await names()).toEqual(['corregido', 'corregido'])
  await b.repo.softDelete('goals', g.id)
  await sb.syncOnce(); await sa.syncOnce()
  expect(await a.repo.all<Goal>('goals')).toEqual([])
})

describe('adoptHousehold', () => {
  test('equipo sin datos propios se vacía para bajar el hogar existente', async () => {
    const a = await device('a', 'local')
    expect(await adoptHousehold(a.db, 'remote')).toBe('replaced')
    expect(await a.db.categories.count()).toBe(0)
    expect((await a.db.meta.get('householdId'))!.value).toBe('remote')
  })
  test('equipo con datos los pasa al hogar remoto', async () => {
    const a = await device('a', 'local')
    const cats = await a.repo.all<Category>('categories')
    await a.repo.saveQuickEntry({ kind: 'expense', amountCents: 5000, categoryId: cats[0].id, description: 'x', date: '2026-12-17' }, 'x')
    expect(await adoptHousehold(a.db, 'remote')).toBe('merged')
    expect((await a.repo.all<Movement>('movements'))[0].householdId).toBe('remote')
  })
  test('mismo hogar no cambia nada', async () => {
    const a = await device('a', 'h1')
    expect(await adoptHousehold(a.db, 'h1')).toBe('same')
  })
})

test('dedupeCategories une categorías repetidas por nombre', async () => {
  const a = await device('a')
  const comida = (await a.repo.all<Category>('categories')).find(c => c.name === 'Comida')!
  const dup = await a.repo.put<Category>('categories', { ...comida, id: undefined as unknown as string, createdAt: '2099-01-01T00:00:00.000Z', keywords: ['chifa'], budgetCents: 60000 })
  await a.repo.saveQuickEntry({ kind: 'expense', amountCents: 100, categoryId: dup.id, description: 'x', date: '2026-12-17' }, 'x')
  await dedupeCategories(a.repo)
  const live = (await a.repo.all<Category>('categories')).filter(c => c.name === 'Comida')
  expect(live).toHaveLength(1)
  expect(live[0].id).toBe(comida.id)
  expect(live[0].budgetCents).toBe(60000)
  expect((await a.repo.all<Movement>('movements'))[0].categoryId).toBe(comida.id)
})

test('el presupuesto de una categoría llega al otro equipo, y quitarlo también', async () => {
  const remote = fakeRemote()
  const [a, b] = [await device('a'), await device('b')]
  await b.db.categories.clear()
  const c = (await a.repo.all<Category>('categories')).find(x => x.name === 'Comida')!
  const onB = async () => (await b.repo.all<Category>('categories')).find(x => x.id === c.id)!.budgetCents
  await a.repo.put<Category>('categories', { ...c, budgetCents: 60000 })
  await createSync(a.db, remote).syncOnce()
  await createSync(b.db, remote).syncOnce()
  expect(await onB()).toBe(60000)
  await a.repo.put<Category>('categories', { ...c, budgetCents: null })
  await createSync(a.db, remote).syncOnce()
  await createSync(b.db, remote).syncOnce()
  expect(await onB()).toBeNull()
})

test('los pases y la cuenta principal llegan al otro equipo', async () => {
  const remote = fakeRemote()
  const [a, b] = [await device('a'), await device('b')]
  await b.db.accounts.clear()
  await a.repo.startAccounts({ cash: 100, bank: 5000, wallet: null, card: null }, '2026-12-17')
  const [efectivo, banco] = ['Efectivo', 'Banco']
  const on = async (d: typeof a, n: string) => (await d.repo.all<Account>('accounts')).find(x => x.name === n)!
  await a.repo.put<Account>('accounts', { ...(await on(a, banco)), mainAt: '2026-12-17T15:00:00.000Z' })
  await a.repo.put<Transfer>('transfers', { fromAccountId: (await on(a, banco)).id, toAccountId: (await on(a, efectivo)).id, amountCents: 200, date: '2026-12-17' })
  await createSync(a.db, remote).syncOnce()
  await createSync(b.db, remote).syncOnce()
  expect((await on(b, banco)).mainAt).toBe('2026-12-17T15:00:00.000Z')
  expect(await b.repo.all<Transfer>('transfers')).toMatchObject([{ amountCents: 200, fromAccountId: (await on(a, banco)).id }])
})

test('dos equipos aportan a la misma meta sin conexión y se suman los dos aportes', async () => {
  const remote = fakeRemote()
  const [a, b] = [await device('a'), await device('b')]
  const [sa, sb] = [createSync(a.db, remote), createSync(b.db, remote)]
  const g = await a.repo.put<Goal>('goals', { name: 'Universidad', targetCents: 300000, initialCents: 0, dueDate: '2027-03-15' })
  await sa.syncOnce()
  await sb.syncOnce()
  for (const [d, amountCents] of [[a, 10000], [b, 20000]] as const) await d.repo.put<GoalDeposit>('goalDeposits', { goalId: g.id, amountCents, date: '2026-12-17' })
  await sa.syncOnce()
  await sb.syncOnce()
  await sa.syncOnce()
  for (const d of [a, b]) {
    expect((await d.repo.all<GoalDeposit>('goalDeposits')).map(x => x.amountCents).sort()).toEqual([10000, 20000])
    expect(await d.repo.all<Goal>('goals')).toMatchObject([{ name: 'Universidad', dueDate: '2027-03-15' }])
  }
})
