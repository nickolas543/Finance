import { upcoming } from '../../domain/bills'
import { monthName, periodLabel, previousPeriod, type Period } from '../../domain/dates'
import { totalDebt } from '../../domain/debts'
import { summarySentences } from '../../domain/insights'
import { categoryBreakdown, monthlyExpenses, periodSummary } from '../../domain/stats'
import type { Bill, Category, Debt, DebtPayment, Movement } from '../../domain/types'
import { useApp, useRows } from '../AppContext'

function shortLabel(p: Period): string {
  return p.kind === 'month' ? monthName(p.index) : periodLabel(p)
}

/** Todo lo calculado para un periodo; null mientras carga. */
export function useFinance(period: Period, opts: { maxRows?: number; upcomingDays?: number } = {}) {
  const { today } = useApp()
  const movements = useRows<Movement>('movements')
  const cats = useRows<Category>('categories')
  const debts = useRows<Debt>('debts')
  const pays = useRows<DebtPayment>('debtPayments')
  const bills = useRows<Bill>('bills')
  if (!movements || !cats || !debts || !pays || !bills) return null

  const rows = categoryBreakdown(movements, cats, period, { maxRows: opts.maxRows })
  const summary = periodSummary(movements, period)
  const prev = previousPeriod(period)
  const monthEnd: Period = period.kind === 'month' ? period : { kind: 'month', year: period.year, index: period.kind === 'quarter' ? period.index * 3 : 12 }
  return {
    movements, cats, debts, pays, bills,
    rows,
    summary,
    debt: totalDebt(debts, pays),
    upcoming: upcoming(bills, today(), opts.upcomingDays ?? 30),
    monthly: monthlyExpenses(movements, monthEnd, 6),
    sentences: summarySentences(rows, summary, shortLabel(period), shortLabel(prev)),
  }
}
