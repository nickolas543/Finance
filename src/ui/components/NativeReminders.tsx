import { useEffect } from 'react'
import { budgetRows } from '../../domain/budget'
import { periodOf } from '../../domain/dates'
import type { Bill, Category, Movement } from '../../domain/types'
import { inTauri, runBudgetNotices, runNativeReminders } from '../../notify/native'
import { useApp, useRows } from '../AppContext'

const HOUR = 60 * 60 * 1000

/** Avisos de pagos y de presupuesto con notificaciones del sistema (solo en la app de PC y de celular). */
export function NativeReminders() {
  const { today } = useApp()
  const bills = useRows<Bill>('bills')
  const movements = useRows<Movement>('movements')
  const cats = useRows<Category>('categories')
  useEffect(() => {
    if (!bills || !inTauri()) return
    const run = () => void runNativeReminders(bills, today()).catch(() => {})
    run()
    const timer = setInterval(run, HOUR)
    return () => clearInterval(timer)
  }, [bills, today])
  useEffect(() => {
    if (!movements || !cats || !inTauri()) return
    const day = today()
    void runBudgetNotices(budgetRows(movements, cats, periodOf(day, 'month')), day.slice(0, 7)).catch(() => {})
  }, [movements, cats, today])
  return null
}
