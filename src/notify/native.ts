import type { ISODate } from '../domain/dates'
import type { Bill } from '../domain/types'
import { dueToday, reminderKey, schedulePlan, type Planned } from './plan'

/** La app corre dentro de Tauri (PC o Android), donde no hay web push: se usan notificaciones del sistema. */
export const inTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
const onPhone = () => /Android|iPhone|iPad/i.test(navigator.userAgent)

const SHOWN = 'finance.reminders.shown'
const CHANNEL = 'pagos'
/** Logo blanco que Android muestra en la barra (res/drawable-xxxhdpi/ic_aviso.png). */
const LOOK = { channelId: CHANNEL, icon: 'ic_aviso', iconColor: '#0b2552' }

function readShown(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SHOWN) ?? '[]') as string[]
  } catch {
    return []
  }
}

/** Las tareas van en fila: así un cambio reciente nunca queda pisado por otro anterior que tardó más. */
let queue: Promise<unknown> = Promise.resolve()
function enqueue(task: () => Promise<void>): Promise<void> {
  const next = queue.then(task, task)
  queue = next.catch(() => {})
  return next
}

/**
 * Programa los avisos con `batch` y no con `sendNotification`: solo `batch` los anota en el teléfono,
 * y sin esa anotación no se pueden cancelar ni se recuperan al reiniciarlo.
 * `sourceJson` es el texto que el complemento guarda y vuelve a leer.
 */
async function scheduleAll(plan: readonly Planned[]): Promise<void> {
  if (plan.length === 0) return
  const { invoke } = await import('@tauri-apps/api/core')
  await invoke('plugin:notification|batch', {
    notifications: plan.map(p => {
      const data = { id: p.id, ...LOOK, title: p.title, body: p.body, schedule: { at: { date: p.at.toISOString(), repeating: false, allowWhileIdle: true } } }
      return { ...data, sourceJson: JSON.stringify(data) }
    }),
  })
}

/** Quita los avisos programados (al cerrar sesión, para que no lleguen los de otra cuenta). */
export const cancelNativeReminders = (): Promise<void> =>
  enqueue(async () => {
    localStorage.removeItem(SHOWN)
    if (!inTauri() || !onPhone()) return
    await (await import('@tauri-apps/plugin-notification')).cancelAll()
  })

/**
 * PC: avisa al abrir la app y cada hora mientras siga abierta.
 * Celular: además deja programados los avisos de los próximos 60 días a las 8:00,
 * así llegan aunque la app esté cerrada.
 */
export const runNativeReminders = (bills: readonly Bill[], today: ISODate, now = new Date()): Promise<void> => enqueue(() => refresh(bills, today, now))

async function refresh(bills: readonly Bill[], today: ISODate, now: Date): Promise<void> {
  if (!inTauri()) return
  const n = await import('@tauri-apps/plugin-notification')
  let granted = await n.isPermissionGranted()
  if (!granted) granted = (await n.requestPermission()) === 'granted'
  if (!granted) return

  const phone = onPhone()
  if (phone) {
    await n.createChannel({ id: CHANNEL, name: 'Pagos por vencer', description: 'Avisos antes de que venza un pago', importance: n.Importance.High })
    await n.cancelAll()
    await scheduleAll(schedulePlan(bills, today, now))
    // Antes de las 8:00 los avisos de hoy ya quedaron programados.
    if (now < new Date(`${today}T13:00:00Z`)) return
  }

  const shown = readShown()
  const due = dueToday(bills, today, new Set(shown))
  if (due.length === 0) return
  n.sendNotification({
    ...(phone ? LOOK : {}),
    title: due.length === 1 ? 'Pago por vencer' : `${due.length} pagos por vencer`,
    body: due.map(r => r.text).join('\n'),
  })
  localStorage.setItem(SHOWN, JSON.stringify([...shown, ...due.map(r => reminderKey(r.bill, r.daysLeft))].slice(-300)))
}
