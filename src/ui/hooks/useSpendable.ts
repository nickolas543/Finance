import { balanceTotals } from '../../domain/accounts'
import { goalStatuses, goalsThisMonth, goalsTotal } from '../../domain/goals'
import { spendable } from '../../domain/spendable'
import type { Goal, GoalDeposit } from '../../domain/types'
import { useApp, useRows } from '../AppContext'
import type { useAccounts } from './useAccounts'
import type { useFinance } from './useFinance'

/**
 * Metas y "Puedes gastar". Recibe lo que la pantalla ya cargó para no leerlo dos veces.
 * `spend` es null si no hay de dónde calcular; todo es undefined mientras carga.
 */
export function useSpendable(f: ReturnType<typeof useFinance>, accounts: ReturnType<typeof useAccounts>) {
  const { today } = useApp()
  const goals = useRows<Goal>('goals')
  const deposits = useRows<GoalDeposit>('goalDeposits')
  if (!f || !accounts || !goals || !deposits) return undefined

  const rows = goalStatuses(goals, deposits, today())
  const money = balanceTotals(accounts.rows)
  const fromAccounts = accounts.configured
  // Sin cuentas configuradas se parte de lo anotado en el mes; sin ingresos anotados no hay de dónde calcular.
  const haveCents = fromAccounts ? money.haveCents : f.summary.incomeCents > 0 ? f.summary.balanceCents : null
  // Lo separado en meses anteriores no sale de los ingresos de este mes.
  const savedCents = fromAccounts ? goalsTotal(rows) : goalsThisMonth(goals, deposits, today())
  return {
    goals: rows,
    deposits,
    spend: haveCents === null ? null : {
      data: spendable(haveCents, f.bills, f.debts, f.pays, today(), savedCents),
      haveCents,
      fromAccounts,
      cardDebtCents: fromAccounts ? money.oweCents : 0,
    },
  }
}
