import Dexie from 'dexie'
import { FinanzasDB } from './db'
import { createRepo } from './repo'
import type { Bill, Category, Debt, Movement } from '../domain/types'

let db: FinanzasDB
let repo: ReturnType<typeof createRepo>
let now = '2026-12-17T10:00:00.000Z'

beforeEach(async () => {
  db = new FinanzasDB(`test-${Math.random()}`)
  repo = createRepo(db, () => now)
  await repo.ensureSeed('h1')
})
afterEach(() => db.delete())

const cat = async (name: string) => (await repo.all<Category>('categories')).find(c => c.name === name)!

test('seed una sola vez', async () => {
  await repo.ensureSeed('h1')
  expect(await repo.all('categories')).toHaveLength(12)
  expect(await repo.all('accounts')).toHaveLength(1)
})

test('put marca dirty, householdId y updatedAt', async () => {
  const m = await repo.put<Movement>('movements', {
    kind: 'expense', amountCents: 5000, date: '2026-12-17', categoryId: (await cat('Comida')).id, accountId: 'a',
    description: 'menú', rawText: null, source: 'form', debtPaymentId: null, billId: null,
  })
  const row = (await db.movements.get(m.id))!
  expect(row).toMatchObject({ dirty: 1, householdId: 'h1', updatedAt: now, createdAt: now, deletedAt: null })
  now = '2026-12-18T00:00:00.000Z'
  await repo.put<Movement>('movements', { ...m, amountCents: 6000 })
  expect(await db.movements.get(m.id)).toMatchObject({ amountCents: 6000, createdAt: '2026-12-17T10:00:00.000Z', updatedAt: now })
})

test('borrado va a papelera, se restaura y se purga a los 30 días', async () => {
  const m = await repo.saveQuickEntry({ kind: 'expense', amountCents: 1000, categoryId: (await cat('Comida')).id, description: 'pan', date: '2026-12-17' }, 'pan 10')
  await repo.softDelete('movements', m.id)
  expect(await repo.all('movements')).toHaveLength(0)
  expect(await repo.all('movements', { includeDeleted: true })).toHaveLength(1)
  await repo.restore('movements', m.id)
  expect(await repo.all('movements')).toHaveLength(1)
  await repo.softDelete('movements', m.id)
  expect(await repo.purgeTrash('2026-12-20')).toBe(0)
  expect(await repo.purgeTrash('2027-01-20')).toBe(1)
  expect(await repo.all('movements', { includeDeleted: true })).toHaveLength(0)
})

test('saveQuickEntry guarda texto original y fuente', async () => {
  const m = await repo.saveQuickEntry({ kind: 'expense', amountCents: 5000, categoryId: (await cat('Comida')).id, description: 'comida', date: '2026-12-17' }, '50 soles comida')
  expect(m).toMatchObject({ rawText: '50 soles comida', source: 'quick', accountId: (await repo.all<{ id: string }>('accounts'))[0].id })
})

test('payBill crea gasto y siguiente pago', async () => {
  const b = await repo.put<Bill>('bills', {
    concept: 'Pensión colegio', amountCents: 85000, categoryId: (await cat('Pensiones')).id, dueDate: '2026-12-31',
    recurrence: 'monthly', anchorDay: 31, remindDays: [3, 1, 0], status: 'pending',
  })
  await repo.payBill(b.id, '2026-12-30')
  const bills = await repo.all<Bill>('bills')
  expect(bills.map(x => [x.dueDate, x.status]).sort()).toEqual([['2026-12-31', 'paid'], ['2027-01-31', 'pending']])
  expect(await repo.all<Movement>('movements')).toMatchObject([{ amountCents: 85000, billId: b.id, date: '2026-12-30' }])
})

test('addDebtPayment crea abono y gasto en Deudas', async () => {
  const d = await repo.put<Debt>('debts', {
    counterparty: 'Banco', direction: 'i_owe', originalCents: 100000, interestPct: null, startDate: '2026-01-01', dueDate: null, installments: null,
  })
  await repo.addDebtPayment(d.id, 30000, '2026-12-17')
  expect(await repo.all('debtPayments')).toHaveLength(1)
  expect(await repo.all<Movement>('movements')).toMatchObject([{ kind: 'expense', categoryId: (await cat('Deudas')).id, amountCents: 30000 }])
})

test('learnKeyword no duplica y la quita de otras categorías', async () => {
  const comida = await cat('Comida')
  await repo.learnKeyword(comida.id, 'Chifa')
  await repo.learnKeyword(comida.id, 'chifa')
  expect((await cat('Comida')).keywords.filter(k => k === 'chifa')).toHaveLength(1)
  await repo.learnKeyword((await cat('Transporte')).id, 'chifa')
  expect((await cat('Comida')).keywords).not.toContain('chifa')
  expect((await cat('Transporte')).keywords).toContain('chifa')
})

test('al actualizar desde la versión anterior se conservan los datos y aparecen los pases', async () => {
  const name = `vieja-${Math.random()}`
  const old = new Dexie(name)
  old.version(1).stores({
    categories: 'id, kind, dirty', accounts: 'id, dirty', movements: 'id, date, categoryId, dirty, billId, debtPaymentId',
    debts: 'id, dirty', debtPayments: 'id, debtId, dirty', bills: 'id, dueDate, status, dirty', meta: 'key',
  })
  await old.table('movements').add({ id: 'm1', amountCents: 5000, deletedAt: null, dirty: 1 })
  await old.table('meta').add({ key: 'householdId', value: 'h9' })
  old.close()
  const now = new FinanzasDB(name)
  const r = createRepo(now)
  expect(await r.all('movements')).toEqual([{ id: 'm1', amountCents: 5000, deletedAt: null }])
  expect((await now.meta.get('householdId'))?.value).toBe('h9')
  expect(await r.all('transfers')).toEqual([])
  await now.delete()
})
