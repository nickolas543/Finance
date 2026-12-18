import Dexie, { type EntityTable } from 'dexie'
import type { Account, Bill, Category, Debt, DebtPayment, Movement } from '../domain/types'

/** Fila local: la entidad + marca de pendiente de sincronizar. */
export type Row<T> = T & { dirty: 0 | 1 }

export type TableName = 'categories' | 'accounts' | 'movements' | 'debts' | 'debtPayments' | 'bills'
export const TABLES: TableName[] = ['categories', 'accounts', 'movements', 'debts', 'debtPayments', 'bills']

export class FinanzasDB extends Dexie {
  categories!: EntityTable<Row<Category>, 'id'>
  accounts!: EntityTable<Row<Account>, 'id'>
  movements!: EntityTable<Row<Movement>, 'id'>
  debts!: EntityTable<Row<Debt>, 'id'>
  debtPayments!: EntityTable<Row<DebtPayment>, 'id'>
  bills!: EntityTable<Row<Bill>, 'id'>
  meta!: EntityTable<{ key: string; value: unknown }, 'key'>

  constructor(name = 'finanzas-claras') {
    super(name)
    this.version(1).stores({
      categories: 'id, kind, dirty',
      accounts: 'id, dirty',
      movements: 'id, date, categoryId, dirty, billId, debtPaymentId',
      debts: 'id, dirty',
      debtPayments: 'id, debtId, dirty',
      bills: 'id, dueDate, status, dirty',
      meta: 'key',
    })
  }
}
