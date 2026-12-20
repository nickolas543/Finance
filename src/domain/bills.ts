import { daysBetween, nextDueDate, type ISODate } from './dates'
import { formatPEN } from './money'
import type { Bill, Draft, Movement } from './types'
import { t } from '../i18n'

const pending = (b: Bill) => b.deletedAt === null && b.status === 'pending'

/** Marcar pagado: crea el gasto y, si es recurrente, el siguiente vencimiento. */
export function markBillPaid(
  b: Bill,
  paidOn: ISODate,
  accountId: string,
): { paid: Bill; movement: Draft<Movement>; next: Draft<Bill> | null } {
  const movement: Draft<Movement> = {
    kind: 'expense',
    amountCents: b.amountCents,
    date: paidOn,
    categoryId: b.categoryId,
    accountId,
    description: b.concept,
    rawText: null,
    source: 'form',
    debtPaymentId: null,
    billId: b.id,
  }
  const nextDate = nextDueDate(b.dueDate, b.recurrence, b.anchorDay)
  const next: Draft<Bill> | null = nextDate
    ? {
        concept: b.concept,
        amountCents: b.amountCents,
        categoryId: b.categoryId,
        dueDate: nextDate,
        recurrence: b.recurrence,
        anchorDay: b.anchorDay,
        remindDays: b.remindDays,
        status: 'pending',
      }
    : null
  return { paid: { ...b, status: 'paid' }, movement, next }
}

function reminderText(b: Bill, daysLeft: number): string {
  const when = daysLeft === 0 ? t('Hoy vence') : daysLeft === 1 ? t('Mañana vence') : t('En {a} días vence', { a: daysLeft })
  return `${when} ${b.concept} · ${formatPEN(b.amountCents)}`
}

export function remindersFor(bills: readonly Bill[], today: ISODate): { bill: Bill; daysLeft: number; text: string }[] {
  return bills
    .filter(pending)
    .map(bill => ({ bill, daysLeft: daysBetween(today, bill.dueDate) }))
    .filter(({ bill, daysLeft }) => bill.remindDays.includes(daysLeft))
    .map(r => ({ ...r, text: reminderText(r.bill, r.daysLeft) }))
}

export function isOverdue(b: Bill, today: ISODate): boolean {
  return pending(b) && today > b.dueDate
}

/** Pendientes vencidos o que vencen dentro de `days` días, por fecha. */
export function upcoming(bills: readonly Bill[], today: ISODate, days: number): Bill[] {
  return bills
    .filter(b => pending(b) && daysBetween(today, b.dueDate) <= days)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}
