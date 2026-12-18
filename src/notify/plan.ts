import { remindersFor } from '../domain/bills'
import { addDays } from '../domain/dates'
import type { ISODate } from '../domain/dates'
import type { Bill } from '../domain/types'

export type Planned = { id: number; at: Date; title: string; body: string }

/** Clave de un aviso: el mismo pago, la misma fecha y los mismos días restantes avisan una sola vez. */
export const reminderKey = (b: Bill, daysLeft: number) => `${b.id}:${b.dueDate}:${daysLeft}`

/** Avisos de hoy que aún no se mostraron en este equipo. */
export function dueToday(bills: readonly Bill[], today: ISODate, shown: ReadonlySet<string>) {
  return remindersFor(bills, today).filter(r => !shown.has(reminderKey(r.bill, r.daysLeft)))
}

/** Entero estable de 31 bits para identificar una notificación programada. */
function idOf(key: string): number {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0
  return h & 0x7fffffff
}

/** Avisos futuros a las 8:00 de Lima (13:00 UTC; Perú no cambia de hora) para los próximos `horizon` días. */
export function schedulePlan(bills: readonly Bill[], today: ISODate, now: Date, horizon = 60): Planned[] {
  const out: Planned[] = []
  for (let i = 0; i <= horizon; i++) {
    const day = addDays(today, i)
    for (const r of remindersFor(bills, day)) {
      const at = new Date(`${day}T13:00:00Z`)
      if (at <= now) continue
      out.push({ id: idOf(reminderKey(r.bill, r.daysLeft)), at, title: 'Pago por vencer', body: r.text })
    }
  }
  return out
}

