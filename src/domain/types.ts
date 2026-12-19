import type { ISODate, Recurrence } from './dates'

export interface Base {
  id: string
  householdId: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export type Kind = 'income' | 'expense'

export interface Category extends Base {
  name: string
  icon: string
  color: string
  kind: Kind
  keywords: string[]
  system?: 'debts'
  /** Límite de gasto al mes; null o ausente = sin presupuesto. */
  budgetCents?: number | null
}

export interface Account extends Base {
  name: string
  type: 'cash' | 'bank' | 'card' | 'wallet'
  initialCents: number
}

export interface Movement extends Base {
  kind: Kind
  amountCents: number
  date: ISODate
  categoryId: string
  accountId: string
  description: string
  rawText: string | null
  source: 'quick' | 'form' | 'whatsapp'
  debtPaymentId: string | null
  billId: string | null
}

export interface Debt extends Base {
  counterparty: string
  direction: 'i_owe' | 'owed_to_me'
  originalCents: number
  interestPct: number | null
  startDate: ISODate
  dueDate: ISODate | null
  installments: number | null
}

export interface DebtPayment extends Base {
  debtId: string
  amountCents: number
  date: ISODate
  accountId: string
}

export interface Bill extends Base {
  concept: string
  amountCents: number
  categoryId: string
  dueDate: ISODate
  recurrence: Recurrence
  anchorDay: number
  remindDays: number[]
  status: 'pending' | 'paid'
}

/** Datos de una entidad sin los campos de sistema. */
export type Draft<T extends Base> = Omit<T, keyof Base>
