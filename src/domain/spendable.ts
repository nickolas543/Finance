import { addDays, daysBetween, nextDueDate, periodOf, periodRange, type ISODate } from './dates'
import { debtBalance } from './debts'
import type { Bill, Debt, DebtPayment } from './types'

/** Cuando falta esto o menos para fin de mes, también se miran los primeros días del siguiente. */
const NEAR_END_DAYS = 7

export type Spendable = {
  /** Lo que queda libre; negativo si no alcanza para lo que falta pagar. */
  freeCents: number
  /** Repartido entre los días que quedan, contando hoy; 0 si no queda nada. */
  perDayCents: number
  daysLeft: number
  until: ISODate
  bills: { cents: number; count: number }
  debts: { cents: number; count: number }
  /** Lo apartado para metas de ahorro. */
  goalsCents: number
  /** Pagos de los primeros días del mes siguiente; solo se calcula cerca de fin de mes. */
  nextMonthCents: number
}

/** Vencimientos pendientes hasta `limit`, con los atrasados y las repeticiones que aún no existen como pago. */
function dueUntil(b: Bill, limit: ISODate): ISODate[] {
  const out: ISODate[] = []
  if (b.deletedAt !== null || b.status !== 'pending') return out
  for (let d: ISODate | null = b.dueDate; d !== null && d <= limit; d = nextDueDate(d, b.recurrence, b.anchorDay)) out.push(d)
  return out
}

/** Cuánto se puede gastar hasta fin de mes sin tocar lo que falta pagar ni lo separado. `haveCents` es lo que se tiene hoy. */
export function spendable(haveCents: number, bills: readonly Bill[], debts: readonly Debt[], pays: readonly DebtPayment[], today: ISODate, goalsCents = 0): Spendable {
  const until = periodRange(periodOf(today, 'month')).to
  const daysLeft = daysBetween(today, until) + 1
  const sum = (limit: ISODate) => {
    const due = bills.map(b => ({ b, n: dueUntil(b, limit).length }))
    return { cents: due.reduce((a, { b, n }) => a + b.amountCents * n, 0), count: due.reduce((a, { n }) => a + n, 0) }
  }
  const month = sum(until)
  const owed = debts
    .filter(d => d.deletedAt === null && d.direction === 'i_owe' && d.dueDate !== null && d.dueDate <= until)
    .map(d => debtBalance(d, pays))
    .filter(c => c > 0)
  const debtCents = owed.reduce((a, b) => a + b, 0)
  const freeCents = haveCents - month.cents - debtCents - goalsCents
  return {
    freeCents,
    perDayCents: Math.max(0, Math.floor(freeCents / daysLeft)),
    daysLeft,
    until,
    bills: month,
    debts: { cents: debtCents, count: owed.length },
    goalsCents,
    nextMonthCents: daysLeft <= NEAR_END_DAYS ? sum(addDays(until, NEAR_END_DAYS)).cents - month.cents : 0,
  }
}
