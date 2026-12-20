import type { ISODate } from './dates'
import type { Debt, DebtPayment, Draft, Movement } from './types'
import { t } from '../i18n'

export type DebtStatus = 'vigente' | 'vencida' | 'pagada'

function paidFor(d: Debt, pays: readonly DebtPayment[]): number {
  return pays.filter(p => p.debtId === d.id && p.deletedAt === null).reduce((a, p) => a + p.amountCents, 0)
}

export function debtBalance(d: Debt, pays: readonly DebtPayment[]): number {
  return Math.max(0, d.originalCents - paidFor(d, pays))
}

export function debtStatus(d: Debt, pays: readonly DebtPayment[], today: ISODate): DebtStatus {
  if (debtBalance(d, pays) === 0) return 'pagada'
  if (d.dueDate && today > d.dueDate) return 'vencida'
  return 'vigente'
}

export function debtProgressPct(d: Debt, pays: readonly DebtPayment[]): number {
  if (d.originalCents <= 0) return 100
  return Math.min(100, Math.round((paidFor(d, pays) / d.originalCents) * 100))
}

/** Un abono a lo que debo es gasto en "Deudas"; un cobro de lo que me deben es ingreso. */
export function paymentToMovement(d: Debt, p: DebtPayment, debtsCategoryId: string, incomeCategoryId: string): Draft<Movement> {
  const iOwe = d.direction === 'i_owe'
  return {
    kind: iOwe ? 'expense' : 'income',
    amountCents: p.amountCents,
    date: p.date,
    categoryId: iOwe ? debtsCategoryId : incomeCategoryId,
    accountId: p.accountId,
    description: `${iOwe ? t('Abono a') : t('Cobro a')} ${d.counterparty}`,
    rawText: null,
    source: 'form',
    debtPaymentId: p.id,
    billId: null,
  }
}

export function totalDebt(ds: readonly Debt[], pays: readonly DebtPayment[]): { iOweCents: number; owedToMeCents: number } {
  let iOweCents = 0
  let owedToMeCents = 0
  for (const d of ds) {
    if (d.deletedAt !== null) continue
    const b = debtBalance(d, pays)
    if (d.direction === 'i_owe') iOweCents += b
    else owedToMeCents += b
  }
  return { iOweCents, owedToMeCents }
}
