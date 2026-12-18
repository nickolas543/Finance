// Lógica pura de send-reminders (sin APIs de Deno, probada con Vitest).

export type BillRow = {
  household_id: string
  concept: string
  amount_cents: number
  due_date: string
  remind_days: number[]
  status: string
  deleted_at: string | null
}

export type Notice = { householdId: string; title: string; body: string }

export function limaToday(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

const DAY = 86_400_000
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY)

const pen = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 })
const formatPEN = (cents: number) => pen.format(cents / 100).replace(/\u00a0/g, ' ')

function line(b: BillRow, daysLeft: number): string {
  const when = daysLeft === 0 ? 'Hoy vence' : daysLeft === 1 ? 'Mañana vence' : `En ${daysLeft} días vence`
  return `${when} ${b.concept} · ${formatPEN(b.amount_cents)}`
}

/** Agrupa por hogar los pagos que hoy tocan recordar (mismas reglas que la app). */
export function buildNotifications(bills: readonly BillRow[], today: string): Notice[] {
  const byHouse = new Map<string, { days: number; text: string }[]>()
  for (const b of bills) {
    if (b.status !== 'pending' || b.deleted_at) continue
    const days = daysBetween(today, b.due_date)
    if (!b.remind_days.includes(days)) continue
    const list = byHouse.get(b.household_id) ?? []
    list.push({ days, text: line(b, days) })
    byHouse.set(b.household_id, list)
  }
  return [...byHouse].map(([householdId, items]) => {
    items.sort((a, b) => a.days - b.days)
    return {
      householdId,
      title: items.length === 1 ? 'Pago por vencer' : `${items.length} pagos por vencer`,
      body: items.map(i => i.text).join('\n'),
    }
  })
}
