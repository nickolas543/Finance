import { v4 as uuid } from 'uuid'
import { addDays, type ISODate } from '../domain/dates'
import { markBillPaid } from '../domain/bills'
import { paymentToMovement } from '../domain/debts'
import { normalize } from '../domain/parser/normalize'
import { seedAccount, seedCategories } from '../domain/seed'
import { accountBalance, sortAccounts } from '../domain/accounts'
import type { Account, Base, Bill, Category, Debt, DebtPayment, Draft, Kind, Movement, Transfer } from '../domain/types'
import { TABLES, type FinanzasDB, type TableName } from './db'
import { t } from '../i18n'

export type QuickSave = { kind: Kind; amountCents: number; categoryId: string; description: string; date: ISODate; accountId?: string; usdCents?: number | null }

/** Lo que se tiene hoy en cada lugar al empezar; null = no lo usa. La tarjeta va como deuda positiva. */
export type Start = { cash: number; bank: number | null; wallet: number | null; card: number | null }

export function createRepo(db: FinanzasDB, clock: () => string = () => new Date().toISOString()) {
  // Dexie tipa cada tabla distinto; aquí las tratamos de forma genérica.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = (t: TableName) => db.table<any, string>(t)

  async function householdId(): Promise<string> {
    const h = await db.meta.get('householdId')
    if (!h) throw new Error('Hogar no inicializado')
    return h.value as string
  }

  /** Siempre posterior a la versión anterior: si otro equipo tiene el reloj adelantado, este cambio igual gana. */
  function stamp(previous?: string): string {
    const now = clock()
    return previous && now <= previous ? new Date(Date.parse(previous) + 1).toISOString() : now
  }

  async function put<T extends Base>(t: TableName, row: Draft<T> & Partial<Base>): Promise<T> {
    const existing = row.id ? await table(t).get(row.id) : undefined
    const now = stamp(existing?.updatedAt)
    const full = {
      ...existing,
      ...row,
      id: row.id ?? uuid(),
      householdId: existing?.householdId ?? row.householdId ?? (await householdId()),
      createdAt: existing?.createdAt ?? row.createdAt ?? now,
      updatedAt: now,
      deletedAt: row.deletedAt ?? existing?.deletedAt ?? null,
      dirty: 1 as const,
    }
    await table(t).put(full)
    const { dirty: _d, ...entity } = full
    return entity as unknown as T
  }

  async function all<T>(t: TableName, opts: { includeDeleted?: boolean } = {}): Promise<T[]> {
    const rows = await table(t).toArray()
    return rows.filter(r => opts.includeDeleted || r.deletedAt === null).map(({ dirty: _d, ...r }) => r as T)
  }

  async function setDeleted(t: TableName, id: string, deletedAt: string | null) {
    const updatedAt = stamp((await table(t).get(id))?.updatedAt)
    await table(t).update(id, { deletedAt, updatedAt, dirty: 1 })
  }

  /** La cuenta elegida o, si no se eligió ninguna, la principal. */
  async function accountOr(id?: string): Promise<string> {
    if (id) return id
    const [main] = sortAccounts(await all<Account>('accounts'))
    if (!main) throw new Error('No hay cuenta')
    return main.id
  }

  /** Mueve el punto de partida para que el saldo de hoy sea `cents`; no crea ningún gasto ni ingreso. */
  async function setBalance(a: Account, cents: number, today: ISODate): Promise<void> {
    await db.transaction('rw', [db.accounts, db.movements, db.transfers, db.meta], async () => {
      const now = accountBalance(a, await all<Movement>('movements'), await all<Transfer>('transfers'), today)
      await put<Account>('accounts', { ...a, initialCents: a.initialCents + cents - now })
    })
  }

  return {
    put,
    all,
    setBalance,

    async ensureSeed(hid: string): Promise<void> {
      await db.transaction('rw', [db.meta, db.categories, db.accounts], async () => {
        if (!(await db.meta.get('householdId'))) await db.meta.put({ key: 'householdId', value: hid })
        const now = clock()
        if ((await db.categories.count()) === 0)
          await db.categories.bulkAdd(seedCategories(hid, now).map(c => ({ ...c, dirty: 1 as const })))
        if ((await db.accounts.count()) === 0) await db.accounts.add({ ...seedAccount(hid, now), dirty: 1 })
      })
    },

    softDelete: (t: TableName, id: string) => setDeleted(t, id, clock()),
    restore: (t: TableName, id: string) => setDeleted(t, id, null),

    /** Borra definitivamente lo que lleva más de 30 días en la papelera. */
    async purgeTrash(today: ISODate): Promise<number> {
      const limit = addDays(today, -30)
      let n = 0
      for (const t of TABLES) {
        const old = await table(t).filter(r => r.deletedAt !== null && r.deletedAt.slice(0, 10) < limit).primaryKeys()
        await table(t).bulkDelete(old)
        n += old.length
      }
      return n
    },

    async saveQuickEntry(p: QuickSave, raw: string): Promise<Movement> {
      return put<Movement>('movements', {
        kind: p.kind,
        amountCents: p.amountCents,
        date: p.date,
        categoryId: p.categoryId,
        accountId: await accountOr(p.accountId),
        description: p.description,
        rawText: raw || null,
        source: raw ? 'quick' : 'form',
        debtPaymentId: null,
        billId: null,
        ...(p.usdCents ? { usdCents: p.usdCents } : {}),
      })
    },

    async payBill(billId: string, paidOn: ISODate, accountId?: string): Promise<void> {
      await db.transaction('rw', [db.bills, db.movements, db.accounts, db.meta], async () => {
        const bill = await db.bills.get(billId)
        if (!bill || bill.status === 'paid') return
        const { paid, movement, next } = markBillPaid(bill, paidOn, await accountOr(accountId))
        await put<Bill>('bills', paid)
        await put<Movement>('movements', movement)
        if (next) await put<Bill>('bills', next)
      })
    },

    async addDebtPayment(debtId: string, cents: number, date: ISODate, accountId?: string): Promise<void> {
      await db.transaction('rw', [db.debts, db.debtPayments, db.movements, db.categories, db.accounts, db.meta], async () => {
        const debt = (await db.debts.get(debtId)) as Debt | undefined
        if (!debt) throw new Error('Deuda no encontrada')
        const cats = await all<Category>('categories')
        const debtsCat = cats.find(c => c.system === 'debts')!
        const incomeCat = cats.find(c => c.kind === 'income' && c.name === 'Otros ingresos') ?? cats.find(c => c.kind === 'income')!
        const pay = await put<DebtPayment>('debtPayments', { debtId, amountCents: cents, date, accountId: await accountOr(accountId) })
        await put<Movement>('movements', paymentToMovement(debt, pay, debtsCat.id, incomeCat.id))
      })
    },

    /** Primera configuración: la cuenta inicial pasa a ser Efectivo y se crean las demás que se usen. */
    async startAccounts(s: Start, today: ISODate): Promise<void> {
      await db.transaction('rw', [db.accounts, db.movements, db.transfers, db.meta], async () => {
        const [first] = sortAccounts(await all<Account>('accounts'))
        await setBalance({ ...first, name: t('Efectivo'), type: 'cash', mainAt: clock() }, s.cash, today)
        const add = (name: string, type: Account['type'], initialCents: number | null) =>
          initialCents === null ? null : put<Account>('accounts', { name, type, initialCents })
        await add(t('Banco'), 'bank', s.bank)
        await add(t('Yape'), 'wallet', s.wallet)
        await add(t('Tarjeta de crédito'), 'card', s.card === null ? null : -s.card)
      })
    },

    /** Recuerda que esta palabra pertenece a la categoría (y a ninguna otra). */
    async learnKeyword(categoryId: string, word: string): Promise<void> {
      const w = normalize(word).trim()
      if (!w) return
      await db.transaction('rw', [db.categories, db.meta], async () => {
        for (const c of await all<Category>('categories')) {
          const has = c.keywords.includes(w)
          if (c.id === categoryId && !has) await put<Category>('categories', { ...c, keywords: [...c.keywords, w] })
          if (c.id !== categoryId && has) await put<Category>('categories', { ...c, keywords: c.keywords.filter(k => k !== w) })
        }
      })
    },
  }
}

export type Repo = ReturnType<typeof createRepo>
