import type { Base, Bill, Category, Debt, DebtPayment, Movement } from '../domain/types'

let n = 0
const base = (id?: string): Base => ({
  id: id ?? `id-${++n}`,
  householdId: 'h1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  deletedAt: null,
})

export const mkCat = (p: Partial<Category> & { name: string }): Category => ({
  ...base(p.id ?? `cat-${p.name}`),
  icon: '•', color: '#000', kind: 'expense', keywords: [], ...p,
})

export const mkMov = (p: Partial<Movement> & { amountCents: number; categoryId: string }): Movement => ({
  ...base(p.id),
  kind: 'expense', date: '2026-12-10', accountId: 'acc', description: '', rawText: null,
  source: 'form', debtPaymentId: null, billId: null, ...p,
})

export const mkDebt = (p: Partial<Debt> = {}): Debt => ({
  ...base(p.id),
  counterparty: 'Banco', direction: 'i_owe', originalCents: 100000, interestPct: null,
  startDate: '2026-01-01', dueDate: '2027-01-31', installments: null, ...p,
})

export const mkPay = (p: Partial<DebtPayment> & { debtId: string; amountCents: number }): DebtPayment => ({
  ...base(p.id), date: '2026-06-01', accountId: 'acc', ...p,
})

export const mkBill = (p: Partial<Bill> = {}): Bill => ({
  ...base(p.id),
  concept: 'Pensión colegio', amountCents: 85000, categoryId: 'cat-Pensiones', dueDate: '2026-01-31',
  recurrence: 'monthly', anchorDay: 31, remindDays: [3, 1, 0], status: 'pending', ...p,
})
