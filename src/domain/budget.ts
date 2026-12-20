import { lastNMonths, previousPeriod, type Period } from './dates'
import { formatPEN, sumCents } from './money'
import { categoryTotal } from './stats'
import type { Category, Movement } from './types'
import { t } from '../i18n'

/** Desde este porcentaje se avisa que el límite está cerca. */
export const NEAR_PCT = 80

export type BudgetLevel = 'ok' | 'near' | 'over'

export type Usage = {
  spentCents: number
  budgetCents: number
  /** Porcentaje usado, entero hacia abajo: 100 solo aparece cuando de verdad se llegó al límite. */
  pct: number
  /** Lo que queda; negativo si se pasó. */
  leftCents: number
  level: BudgetLevel
}

export type BudgetRow = Usage & { category: Category }

function usage(spentCents: number, budgetCents: number): Usage {
  const pct = Math.floor((spentCents * 100) / budgetCents)
  return {
    spentCents,
    budgetCents,
    pct,
    leftCents: budgetCents - spentCents,
    level: spentCents > budgetCents ? 'over' : pct >= NEAR_PCT ? 'near' : 'ok',
  }
}

/** Presupuesto de una categoría en el mes; null si no tiene límite. */
export function budgetOf(ms: readonly Movement[], c: Category, month: Period): BudgetRow | null {
  if (c.kind !== 'expense' || !c.budgetCents) return null
  return { category: c, ...usage(categoryTotal(ms, c.id, month), c.budgetCents) }
}

/** Categorías con límite, primero las más cercanas a agotarse. */
export function budgetRows(ms: readonly Movement[], cats: readonly Category[], month: Period): BudgetRow[] {
  return cats
    .map(c => budgetOf(ms, c, month))
    .filter(r => r !== null)
    .sort((a, b) => b.spentCents / b.budgetCents - a.spentCents / a.budgetCents || a.category.name.localeCompare(b.category.name, 'es'))
}

/** Suma de todas las categorías con límite; null si no hay ninguna. */
export function budgetTotal(rows: readonly BudgetRow[]): Usage | null {
  if (rows.length === 0) return null
  return usage(sumCents(rows.map(r => r.spentCents)), sumCents(rows.map(r => r.budgetCents)))
}

/**
 * Gasto mensual habitual: promedio de los meses con gasto entre los 3 anteriores,
 * redondeado hacia arriba a 10 soles. null si no hay historia.
 */
export function usualMonthly(ms: readonly Movement[], categoryId: string, month: Period): number | null {
  const spent = lastNMonths(previousPeriod(month), 3).map(p => categoryTotal(ms, categoryId, p)).filter(c => c > 0)
  if (spent.length === 0) return null
  return Math.ceil(spent.reduce((a, b) => a + b, 0) / spent.length / 1000) * 1000
}

/** "Te quedan S/ 180.00", "Llegaste justo al límite" o "Te pasaste por S/ 30.00". */
export function leftText(r: Usage): string {
  if (r.leftCents > 0) return t('Te quedan {a}', { a: formatPEN(r.leftCents) })
  return r.leftCents === 0 ? t('Llegaste justo al límite') : t('Te pasaste por {a}', { a: formatPEN(-r.leftCents) })
}
