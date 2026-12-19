import type { ISODate } from '../domain/dates'
import type { Bill } from '../domain/types'
import { dueToday, reminderKey, schedulePlan } from './plan'

/** La app corre dentro de Tauri (PC o Android), donde no hay web push: se usan notificaciones del sistema. */
export const inTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
const onPhone = () => /Android|iPhone|iPad/i.test(navigator.userAgent)

const SHOWN = 'finance.reminders.shown'
const CHANNEL = 'pagos'

function readShown(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SHOWN) ?? '[]') as string[]
  } catch {
    return []
  }
}

/** Quita los avisos programados (al cerrar sesión, para que no lleguen los de otra cuenta). */
export async function cancelNativeReminders(): Promise<void> {
  localStorage.removeItem(SHOWN)
  if (!inTauri() || !onPhone()) return
  const n = await import('@tauri-apps/plugin-notification')
  const ids = (await n.pending()).map(p => p.id)
  if (ids.length) await n.cancel(ids)
}

/**
 * PC: avisa al abrir la app y cada hora mientras siga abierta.
 * Celular: además deja programados los avisos de los próximos 60 días a las 8:00,
 * así llegan aunque la app esté cerrada.
 */
export async function runNativeReminders(bills: readonly Bill[], today: ISODate, now = new Date()): Promise<void> {
  if (!inTauri()) return
  const n = await import('@tauri-apps/plugin-notification')
  let granted = await n.isPermissionGranted()
  if (!granted) granted = (await n.requestPermission()) === 'granted'
  if (!granted) return

  const phone = onPhone()
  if (phone) {
    await n.createChannel({ id: CHANNEL, name: 'Pagos por vencer', description: 'Avisos antes de que venza un pago', importance: n.Importance.High })
    const previous = (await n.pending()).map(p => p.id)
    if (previous.length) await n.cancel(previous)
    for (const p of schedulePlan(bills, today, now)) {
      n.sendNotification({ id: p.id, channelId: CHANNEL, title: p.title, body: p.body, schedule: n.Schedule.at(p.at, false, true) })
    }
    // Antes de las 8:00 los avisos de hoy ya quedaron programados.
    if (now < new Date(`${today}T13:00:00Z`)) return
  }

  const shown = readShown()
  const due = dueToday(bills, today, new Set(shown))
  if (due.length === 0) return
  n.sendNotification({
    channelId: phone ? CHANNEL : undefined,
    title: due.length === 1 ? 'Pago por vencer' : `${due.length} pagos por vencer`,
    body: due.map(r => r.text).join('\n'),
  })
  localStorage.setItem(SHOWN, JSON.stringify([...shown, ...due.map(r => reminderKey(r.bill, r.daysLeft))].slice(-300)))
}
