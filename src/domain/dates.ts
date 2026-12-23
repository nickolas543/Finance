import { getLang, t } from '../i18n'
// Fechas de negocio como 'YYYY-MM-DD' en zona America/Lima.

export type ISODate = string

export type Period = { kind: 'month' | 'quarter' | 'year'; year: number; index: number }

export type Recurrence = 'none' | 'weekly' | 'monthly' | 'yearly'

const limaFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function todayLima(now: Date = new Date()): ISODate {
  return limaFormat.format(now)
}

function parts(d: ISODate): [number, number, number] {
  const [y, m, day] = d.split('-').map(Number)
  return [y, m, day]
}

function fmt(y: number, m: number, d: number): ISODate {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

function toUTC(d: ISODate): number {
  const [y, m, day] = parts(d)
  return Date.UTC(y, m - 1, day)
}

function fromUTC(ms: number): ISODate {
  const x = new Date(ms)
  return fmt(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate())
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromUTC(toUTC(d) + n * 86_400_000)
}

/** Días desde a hasta b (b − a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000)
}

export function periodRange(p: Period): { from: ISODate; to: ISODate } {
  if (p.kind === 'month') return { from: fmt(p.year, p.index, 1), to: fmt(p.year, p.index, daysInMonth(p.year, p.index)) }
  if (p.kind === 'quarter') {
    const first = (p.index - 1) * 3 + 1
    const last = first + 2
    return { from: fmt(p.year, first, 1), to: fmt(p.year, last, daysInMonth(p.year, last)) }
  }
  return { from: fmt(p.year, 1, 1), to: fmt(p.year, 12, 31) }
}

export function previousPeriod(p: Period): Period {
  if (p.kind === 'year') return { kind: 'year', year: p.year - 1, index: 1 }
  const size = p.kind === 'month' ? 12 : 4
  return p.index === 1 ? { kind: p.kind, year: p.year - 1, index: size } : { kind: p.kind, year: p.year, index: p.index - 1 }
}

export function periodOf(date: ISODate, kind: Period['kind']): Period {
  const [y, m] = parts(date)
  if (kind === 'month') return { kind, year: y, index: m }
  if (kind === 'quarter') return { kind, year: y, index: Math.floor((m - 1) / 3) + 1 }
  return { kind, year: y, index: 1 }
}

export function lastNMonths(end: Period, n: number): Period[] {
  const out: Period[] = []
  let p: Period = { kind: 'month', year: end.year, index: end.index }
  for (let i = 0; i < n; i++) {
    out.unshift(p)
    p = previousPeriod(p)
  }
  return out
}

export function isWithin(d: ISODate, r: { from: ISODate; to: ISODate }): boolean {
  return d >= r.from && d <= r.to
}

/** Siguiente vencimiento. anchorDay conserva el "día 31" aunque un mes lo recorte. */
export function nextDueDate(due: ISODate, rule: Recurrence, anchorDay: number): ISODate | null {
  const [y, m] = parts(due)
  switch (rule) {
    case 'none':
      return null
    case 'weekly':
      return addDays(due, 7)
    case 'monthly': {
      const ny = m === 12 ? y + 1 : y
      const nm = m === 12 ? 1 : m + 1
      return fmt(ny, nm, Math.min(anchorDay, daysInMonth(ny, nm)))
    }
    case 'yearly':
      return fmt(y + 1, m, Math.min(anchorDay, daysInMonth(y + 1, m)))
  }
}

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function periodLabel(p: Period): string {
  if (p.kind === 'month') return `${monthName(p.index)} ${p.year}`
  if (p.kind === 'quarter') return t('trimestre {n} de {año}', { n: p.index, año: p.year })
  return `${p.year}`
}

export function monthName(index: number): string {
  return (getLang() === 'en' ? MONTHS_EN : MONTHS_ES)[index - 1]
}

/** "19 dic 2026": como se dice, y cabe junto al monto y al botón en el celular. */
export function shortDate(iso: ISODate): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${monthName(m).slice(0, 3)} ${y}`
}
