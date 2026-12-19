import { FinanzasDB, TABLES } from './db'
import { createRepo } from './repo'
import { guardRepo } from './readOnly'
import { csvCell, exportCsv } from './exportCsv'
import { adoptHousehold, createSync, pendingCount, resetLocal, type RemoteStore } from './sync'

async function device() {
  const db = new FinanzasDB(`acc-${Math.random()}`)
  const repo = createRepo(db)
  await repo.ensureSeed('casa-a')
  const cat = (await db.categories.toArray())[0].id
  await repo.saveQuickEntry({ kind: 'expense', amountCents: 1250, categoryId: cat, description: '=menú, "rico"', date: '2026-12-01' }, 'x')
  return { db, repo }
}
const store = (over: Partial<RemoteStore> = {}): RemoteStore => ({ upsert: async () => {}, pullSince: async () => [], ...over })

test('otra cuenta en el mismo equipo nunca recibe los datos de la anterior', async () => {
  const { db } = await device()
  expect(await adoptHousehold(db, 'casa-a')).toBe('same')
  expect(await adoptHousehold(db, 'casa-b')).toBe('replaced')
  expect(await db.movements.count()).toBe(0)
  expect(await db.categories.count()).toBe(0)
})

test('cerrar sesión deja el equipo vacío, sin PIN y con un hogar nuevo', async () => {
  const { db } = await device()
  await db.meta.put({ key: 'pin', value: 'x' })
  await resetLocal(db)
  expect(await db.movements.count()).toBe(0)
  expect((await db.meta.toArray()).map(m => m.key)).toEqual(['householdId'])
  expect((await db.meta.get('householdId'))!.value).not.toBe('casa-a')
})

test('con el plan vencido no intenta subir, pero sí baja y conserva lo pendiente', async () => {
  const { db } = await device()
  const before = await pendingCount(db)
  let pulls = 0
  const remote = store({
    upsert: async () => { throw new Error('row-level security') },
    pullSince: async () => { pulls++; return [] },
  })
  await createSync(db, remote, () => false).syncOnce()
  expect(pulls).toBe(TABLES.length)
  expect(before).toBeGreaterThan(0)
  expect(await pendingCount(db)).toBe(before)
})

test('el guardián bloquea cambios y deja leer', async () => {
  const { db, repo } = await device()
  let warned = 0
  const ro = guardRepo(repo, () => true, () => warned++)
  void ro.softDelete('movements', (await db.movements.toArray())[0].id)
  expect(warned).toBe(1)
  expect(await ro.all('movements')).toHaveLength(1)
})

test('exporta a CSV sin fórmulas peligrosas', async () => {
  const { repo } = await device()
  expect(await exportCsv(repo)).toContain(`"'=menú, ""rico""",12.50`)
  expect(csvCell(-5)).toBe('-5')
})
