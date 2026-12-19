// Sincronización offline-first: cada equipo guarda todo en IndexedDB y,
// cuando hay red, sube lo pendiente (dirty) y baja lo nuevo del servidor.
// Conflictos: gana el updatedAt más reciente. Qué bajar: synced_at del servidor.

import { v4 as uuid } from 'uuid'
import { normalize } from '../domain/parser/normalize'
import { isSeed, sameName, sortAccounts } from '../domain/accounts'
import type { Account, Base, Bill, Category, DebtPayment, Movement, Transfer } from '../domain/types'
import { TABLES, type FinanzasDB, type Row, type TableName } from './db'
import type { Repo } from './repo'

export type RemoteTable = 'categories' | 'accounts' | 'movements' | 'debts' | 'debt_payments' | 'bills' | 'transfers' | 'goals' | 'goal_deposits'
type RemoteRow = Record<string, unknown>

export interface RemoteStore {
  upsert(table: RemoteTable, rows: RemoteRow[]): Promise<void>
  /** Filas del hogar con synced_at > since, ordenadas por synced_at. */
  pullSince(table: RemoteTable, householdId: string, since: string | null): Promise<RemoteRow[]>
}

const toSnakeKey = (k: string) => k.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`)
export const remoteName = (t: TableName) => toSnakeKey(t) as RemoteTable

const toCamelKey = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
const TIMESTAMPS = new Set(['createdAt', 'updatedAt', 'deletedAt', 'mainAt'])

export function toRemote(row: Record<string, unknown>): RemoteRow {
  const out: RemoteRow = {}
  for (const [k, v] of Object.entries(row)) if (k !== 'dirty') out[toSnakeKey(k)] = v
  return out
}

export function fromRemote(row: RemoteRow): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(row)) {
    if (k === 'synced_at') continue
    const key = toCamelKey(k)
    out[key] = TIMESTAMPS.has(key) && typeof v === 'string' ? new Date(v).toISOString() : v
  }
  return out
}

/** Decide qué filas remotas se guardan localmente. */
export function mergeRemote<T extends Base>(local: (T & { dirty: 0 | 1 })[], remote: T[]): { upserts: T[]; skipped: number } {
  const byId = new Map(local.map(l => [l.id, l]))
  const upserts: T[] = []
  let skipped = 0
  for (const r of remote) {
    const l = byId.get(r.id)
    if (!l || r.updatedAt >= l.updatedAt) upserts.push(r)
    else skipped++
  }
  return { upserts, skipped }
}

export type SyncResult = { pushed: number; pulled: number }

/** `canPush` en false (plan vencido): solo baja; lo pendiente espera a que se reactive. */
export function createSync(db: FinanzasDB, remote: RemoteStore, canPush: () => boolean = () => true) {
  let running: Promise<SyncResult> | null = null

  async function householdId(): Promise<string> {
    const h = await db.meta.get('householdId')
    if (!h) throw new Error('Hogar no inicializado')
    return h.value as string
  }

  async function syncTable(t: TableName, hid: string): Promise<SyncResult> {
    const table = db.table<Row<Base>, string>(t)

    // 1) Subir pendientes.
    const dirty = canPush() ? await table.where('dirty').equals(1).toArray() : []
    if (dirty.length) {
      await remote.upsert(remoteName(t), dirty.map(r => toRemote(r as unknown as Record<string, unknown>)))
      await db.transaction('rw', table, async () => {
        for (const sent of dirty) {
          const now = await table.get(sent.id)
          // Si cambió mientras subíamos, queda pendiente para la próxima vuelta.
          if (now && now.updatedAt === sent.updatedAt) await table.update(sent.id, { dirty: 0 })
        }
      })
    }

    // 2) Bajar lo nuevo.
    const key = `pulled:${t}`
    const since = ((await db.meta.get(key))?.value as string | undefined) ?? null
    const rows = await remote.pullSince(remoteName(t), hid, since)
    if (rows.length) {
      const entities = rows.map(r => fromRemote(r) as unknown as Base)
      await db.transaction('rw', [table, db.meta], async () => {
        const local = (await table.bulkGet(entities.map(e => e.id))).filter((x): x is Row<Base> => !!x)
        const { upserts } = mergeRemote(local, entities)
        await table.bulkPut(upserts.map(u => ({ ...u, dirty: 0 as const })))
        await db.meta.put({ key, value: rows[rows.length - 1].synced_at as string })
      })
    }
    return { pushed: dirty.length, pulled: rows.length }
  }

  async function run(): Promise<SyncResult> {
    const hid = await householdId()
    const total: SyncResult = { pushed: 0, pulled: 0 }
    for (const t of TABLES) {
      const r = await syncTable(t, hid)
      total.pushed += r.pushed
      total.pulled += r.pulled
    }
    return total
  }

  return {
    /** Una vuelta completa; si ya hay una en curso, espera esa. */
    syncOnce(): Promise<SyncResult> {
      running ??= run().finally(() => (running = null))
      return running
    },
  }
}

export type Sync = ReturnType<typeof createSync>

/**
 * Alinea el equipo con el hogar que devolvió el servidor.
 * - same: ya era ese hogar.
 * - replaced: el equipo no tenía datos propios, o eran de otra cuenta; se vacía y se bajará todo.
 * - merged: tenía datos anotados antes de tener cuenta; se pasan al hogar remoto y se suben.
 */
export async function adoptHousehold(db: FinanzasDB, remoteId: string): Promise<'same' | 'replaced' | 'merged'> {
  const current = (await db.meta.get('householdId'))?.value
  // `linked`: estos datos ya pertenecen a una cuenta; nunca deben pasar a otra.
  const linked = (await db.meta.get('linked'))?.value === true
  await db.meta.put({ key: 'linked', value: true })
  if (current === remoteId) return 'same'
  const hasData = !linked && (await db.movements.count()) + (await db.debts.count()) + (await db.bills.count()) + (await db.goals.count()) > 0
  await db.transaction('rw', [...TABLES.map(t => db.table(t)), db.meta], async () => {
    for (const t of TABLES) {
      if (hasData) await db.table(t).toCollection().modify({ householdId: remoteId, dirty: 1 })
      else await db.table(t).clear()
    }
    for (const t of TABLES) await db.meta.delete(`pulled:${t}`)
    await db.meta.put({ key: 'householdId', value: remoteId })
  })
  return hasData ? 'merged' : 'replaced'
}

/** Registros que aún no llegaron a la nube. */
export async function pendingCount(db: FinanzasDB): Promise<number> {
  const counts = await Promise.all(TABLES.map(t => db.table(t).where('dirty').equals(1).count()))
  return counts.reduce((a, b) => a + b, 0)
}

/** Deja el equipo como recién instalado (al cerrar sesión o eliminar la cuenta). */
export async function resetLocal(db: FinanzasDB): Promise<void> {
  await db.transaction('rw', [...TABLES.map(t => db.table(t)), db.meta], async () => {
    for (const t of TABLES) await db.table(t).clear()
    await db.meta.clear()
    await db.meta.put({ key: 'householdId', value: uuid() })
  })
}

/** Une categorías repetidas (mismo nombre y tipo), p. ej. tras juntar dos equipos. */
export async function dedupeCategories(repo: Repo): Promise<number> {
  const cats = await repo.all<Category>('categories')
  const groups = new Map<string, Category[]>()
  for (const c of cats) {
    const k = `${c.kind}:${normalize(c.name)}`
    groups.set(k, [...(groups.get(k) ?? []), c])
  }
  let removed = 0
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const [keep, ...dups] = [...group].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const dupIds = new Set(dups.map(d => d.id))
    const keywords = [...new Set([...keep.keywords, ...dups.flatMap(d => d.keywords)])]
    const budgetCents = group.find(c => c.budgetCents)?.budgetCents ?? null
    await repo.put<Category>('categories', { ...keep, keywords, budgetCents: keep.budgetCents ?? budgetCents })
    for (const m of await repo.all<Movement>('movements', { includeDeleted: true }))
      if (dupIds.has(m.categoryId)) await repo.put<Movement>('movements', { ...m, categoryId: keep.id })
    for (const b of await repo.all<Bill>('bills', { includeDeleted: true }))
      if (dupIds.has(b.categoryId)) await repo.put<Bill>('bills', { ...b, categoryId: keep.id })
    for (const d of dups) await repo.softDelete('categories', d.id)
    removed += dups.length
  }
  return removed
}

/**
 * Une cuentas repetidas (mismo nombre y tipo) y absorbe la cuenta inicial sin configurar
 * cuando otro equipo ya configuró las suyas. Los movimientos pasan a la que queda.
 */
export async function dedupeAccounts(repo: Repo): Promise<number> {
  const accounts = await repo.all<Account>('accounts')
  const real = accounts.filter(a => !isSeed(a))
  const into = new Map<string, string>() // repetida → la que queda
  // Una configurada nunca se une a una semilla: así las dos no se apuntan entre sí.
  const byAge = [...(real.length > 0 ? real : accounts)].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
  for (const a of accounts) {
    const keep = isSeed(a) && real.length > 0 ? sortAccounts(real)[0] : byAge.find(b => b.type === a.type && sameName(b.name, a.name))!
    if (keep.id !== a.id) into.set(a.id, keep.id)
  }
  if (into.size === 0) return 0
  // Una semilla puede apuntar a una cuenta que también es repetida.
  const target = (id: string): string => (into.has(id) ? target(into.get(id)!) : id)

  for (const a of accounts) {
    const extra = accounts.filter(d => d.id !== a.id && target(d.id) === a.id).reduce((n, d) => n + d.initialCents, 0)
    if (!into.has(a.id) && extra !== 0) await repo.put<Account>('accounts', { ...a, initialCents: a.initialCents + extra })
  }
  for (const m of await repo.all<Movement>('movements', { includeDeleted: true }))
    if (into.has(m.accountId)) await repo.put<Movement>('movements', { ...m, accountId: target(m.accountId) })
  for (const p of await repo.all<DebtPayment>('debtPayments', { includeDeleted: true }))
    if (into.has(p.accountId)) await repo.put<DebtPayment>('debtPayments', { ...p, accountId: target(p.accountId) })
  for (const t of await repo.all<Transfer>('transfers', { includeDeleted: true })) {
    const [fromAccountId, toAccountId] = [target(t.fromAccountId), target(t.toAccountId)]
    if (fromAccountId === t.fromAccountId && toAccountId === t.toAccountId) continue
    if (fromAccountId === toAccountId) await repo.softDelete('transfers', t.id)
    else await repo.put<Transfer>('transfers', { ...t, fromAccountId, toAccountId })
  }
  for (const id of into.keys()) await repo.softDelete('accounts', id)
  return into.size
}
