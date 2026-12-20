import { daysBetween, isWithin, lastNMonths, monthName, periodRange, previousPeriod, type ISODate, type Period } from './dates'
import { periodSummary, type Summary } from './stats'
import type { Category, Debt, DebtPayment, Kind, Movement } from './types'
import { t } from '../i18n'

export type ReportColumn = { label: string; period: Period }
/** cents[i] corresponde a la columna i. */
export type ReportRow = { id: string; name: string; cents: number[] }

const capital = (s: string) => s[0].toUpperCase() + s.slice(1)

/** Mes → ese mes y los dos anteriores; trimestre → sus tres meses; año → sus cuatro trimestres. */
export function reportColumns(p: Period): ReportColumn[] {
  if (p.kind === 'year')
    return [1, 2, 3, 4].map(q => ({ label: t('Trimestre {a}', { a: q }), period: { kind: 'quarter', year: p.year, index: q } }))
  const end: Period = { kind: 'month', year: p.year, index: p.kind === 'month' ? p.index : p.index * 3 }
  return lastNMonths(end, 3).map(period => ({ label: capital(monthName(period.index)), period }))
}

/** Montos por categoría y columna, de mayor a menor; lo que no cabe en `max` filas va a "Otras". */
export function reportRows(ms: readonly Movement[], cats: readonly Category[], cols: readonly ReportColumn[], kind: Kind, max: number): ReportRow[] {
  const ranges = cols.map(c => periodRange(c.period))
  const names = new Map(cats.map(c => [c.id, c.name]))
  const byCat = new Map<string, ReportRow>()
  for (const m of ms) {
    if (m.deletedAt !== null || m.kind !== kind) continue
    const i = ranges.findIndex(r => isWithin(m.date, r))
    if (i < 0) continue
    const row = byCat.get(m.categoryId) ?? { id: m.categoryId, name: names.get(m.categoryId) ?? t('Sin categoría'), cents: cols.map(() => 0) }
    row.cents[i] += m.amountCents
    byCat.set(m.categoryId, row)
  }
  const sum = (r: ReportRow) => r.cents.reduce((a, b) => a + b, 0)
  const rows = [...byCat.values()].sort((a, b) => sum(b) - sum(a) || a.name.localeCompare(b.name))
  if (rows.length <= max) return rows
  const rest = rows.slice(max - 1)
  return [...rows.slice(0, max - 1), { id: 'other', name: t('Otras'), cents: cols.map((_, i) => rest.reduce((a, r) => a + r.cents[i], 0)) }]
}

/** Lo que debía la casa al terminar ese día. */
export function debtAsOf(debts: readonly Debt[], pays: readonly DebtPayment[], day: ISODate): number {
  let total = 0
  for (const d of debts) {
    if (d.deletedAt !== null || d.direction !== 'i_owe' || d.startDate > day) continue
    const paid = pays.filter(p => p.deletedAt === null && p.debtId === d.id && p.date <= day).reduce((a, p) => a + p.amountCents, 0)
    total += Math.max(0, d.originalCents - paid)
  }
  return total
}

export type Indicators = Summary & {
  /** Gasto y ahorro como % de lo que ingresó; null si no hubo ingresos. */
  spentPct: number | null
  savedPct: number | null
  perDayCents: number
  debtCents: number
}

export function indicators(ms: readonly Movement[], debts: readonly Debt[], pays: readonly DebtPayment[], p: Period, today: ISODate): Indicators {
  const s = periodSummary(ms, p)
  const { from, to } = periodRange(p)
  const end = today < to ? today : to
  const days = Math.max(1, daysBetween(from, end) + 1)
  const pct = (n: number) => (s.incomeCents > 0 ? Math.round((n / s.incomeCents) * 100) : null)
  return { ...s, spentPct: pct(s.expenseCents), savedPct: pct(s.balanceCents), perDayCents: Math.round(s.expenseCents / days), debtCents: debtAsOf(debts, pays, end) }
}

export const previousIndicators = (ms: readonly Movement[], debts: readonly Debt[], pays: readonly DebtPayment[], p: Period, today: ISODate) =>
  indicators(ms, debts, pays, previousPeriod(p), today)
