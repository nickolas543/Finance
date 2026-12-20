import { isWithin, lastNMonths, periodRange, previousPeriod, type Period } from './dates'
import type { Category, Movement } from './types'
import { t } from '../i18n'

export type CategoryRow = {
  categoryId: string | 'other'
  name: string
  icon: string
  color: string
  cents: number
  pct: number
  prevCents: number
  changePct: number | null
}

export type Summary = { incomeCents: number; expenseCents: number; balanceCents: number }

const live = (m: Movement) => m.deletedAt === null

function expensesIn(ms: readonly Movement[], p: Period): Movement[] {
  const r = periodRange(p)
  return ms.filter(m => live(m) && m.kind === 'expense' && isWithin(m.date, r))
}

function byCategory(ms: readonly Movement[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const m of ms) out.set(m.categoryId, (out.get(m.categoryId) ?? 0) + m.amountCents)
  return out
}

/** Cambio porcentual entero; null si no hay base para comparar. */
export function changePct(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

/** Porcentajes con 1 decimal que suman exactamente 100 (mayor residuo). */
function percentages(values: readonly number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0)
  if (total === 0) return values.map(() => 0)
  const raw = values.map(v => (v * 1000) / total)
  const floors = raw.map(Math.floor)
  let left = 1000 - floors.reduce((a, b) => a + b, 0)
  const order = raw.map((r, i) => ({ i, rem: r - floors[i] })).sort((a, b) => b.rem - a.rem || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    floors[i] += 1
    left -= 1
  }
  return floors.map(t => t / 10)
}

export function categoryBreakdown(
  ms: readonly Movement[],
  cats: readonly Category[],
  p: Period,
  opts: { maxRows?: number } = {},
): CategoryRow[] {
  const cur = byCategory(expensesIn(ms, p))
  const prev = byCategory(expensesIn(ms, previousPeriod(p)))
  const catById = new Map(cats.map(c => [c.id, c]))

  let rows = [...cur.entries()]
    .map(([id, cents]) => {
      const c = catById.get(id)
      return {
        categoryId: id,
        name: c?.name ?? t('Sin categoría'),
        icon: c?.icon ?? '•',
        color: c?.color ?? '#94a3b8',
        cents,
        prevCents: prev.get(id) ?? 0,
      }
    })
    .sort((a, b) => b.cents - a.cents)

  const max = opts.maxRows
  if (max && rows.length > max) {
    const rest = rows.slice(max - 1)
    rows = [
      ...rows.slice(0, max - 1),
      {
        categoryId: 'other',
        name: t('Otras'),
        icon: '…',
        color: '#94a3b8',
        cents: rest.reduce((a, r) => a + r.cents, 0),
        prevCents: rest.reduce((a, r) => a + r.prevCents, 0),
      },
    ]
  }

  const pcts = percentages(rows.map(r => r.cents))
  return rows.map((r, i) => ({ ...r, pct: pcts[i], changePct: changePct(r.cents, r.prevCents) }))
}

export function periodSummary(ms: readonly Movement[], p: Period): Summary {
  const r = periodRange(p)
  let incomeCents = 0
  let expenseCents = 0
  for (const m of ms) {
    if (!live(m) || !isWithin(m.date, r)) continue
    if (m.kind === 'income') incomeCents += m.amountCents
    else expenseCents += m.amountCents
  }
  return { incomeCents, expenseCents, balanceCents: incomeCents - expenseCents }
}

export function monthlyExpenses(ms: readonly Movement[], end: Period, n: number): { period: Period; cents: number }[] {
  return lastNMonths(end, n).map(period => ({
    period,
    cents: expensesIn(ms, period).reduce((a, m) => a + m.amountCents, 0),
  }))
}

/** Total gastado en una categoría dentro del periodo. */
export function categoryTotal(ms: readonly Movement[], categoryId: string, p: Period): number {
  return expensesIn(ms, p)
    .filter(m => m.categoryId === categoryId)
    .reduce((a, m) => a + m.amountCents, 0)
}
