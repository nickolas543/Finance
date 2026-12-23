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
  /** Ajuste para que el saldo calculado coincida con el real. */
  initialCents: number
  /** Cuándo se eligió como principal; gana la marca más reciente. */
  mainAt?: string | null
}

/** Dinero que pasa de una cuenta a otra: no es gasto ni ingreso. */
export interface Transfer extends Base {
  fromAccountId: string
  toAccountId: string
  amountCents: number
  date: ISODate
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
  /** Si se anotó en dólares, los centavos de dólar; amountCents lleva los soles ya convertidos. */
  usdCents?: number | null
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

/** Meta de ahorro: dinero que sigue en las cuentas, pero apartado para algo. */
export interface Goal extends Base {
  name: string
  targetCents: number
  /** Lo que ya se tenía guardado al crearla. */
  initialCents: number
  dueDate: ISODate | null
}

/** Aporte a una meta; negativo = dinero que se sacó. */
export interface GoalDeposit extends Base {
  goalId: string
  amountCents: number
  date: ISODate
}

/** Datos de una entidad sin los campos de sistema. */
export type Draft<T extends Base> = Omit<T, keyof Base>
