import { useEffect } from 'react'
import type { Bill } from '../../domain/types'
import { inTauri, runNativeReminders } from '../../notify/native'
import { useApp, useRows } from '../AppContext'

const HOUR = 60 * 60 * 1000

/** Avisos de pagos con notificaciones del sistema (solo en la app de PC y de celular). */
export function NativeReminders() {
  const { today } = useApp()
  const bills = useRows<Bill>('bills')
  useEffect(() => {
    if (!bills || !inTauri()) return
    const run = () => void runNativeReminders(bills, today()).catch(() => {})
    run()
    const timer = setInterval(run, HOUR)
    return () => clearInterval(timer)
  }, [bills, today])
  return null
}
