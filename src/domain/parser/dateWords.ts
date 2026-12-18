import { addDays, type ISODate } from '../dates'
import { normalize, trimPunct } from './normalize'

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
const RELATIVE: Record<string, number> = { hoy: 0, ayer: -1, anteayer: -2, antier: -2 }

function dow(d: ISODate): number {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day)).getUTCDay()
}

/**
 * Busca una fecha en los tokens. Devuelve la fecha y los índices de tokens que
 * la forman (para quitarlos de la descripción). Por defecto: hoy.
 */
export function findDate(tokens: readonly string[], today: ISODate): { date: ISODate; tokenIdx: number[] } {
  for (let i = 0; i < tokens.length; i++) {
    const t = normalize(trimPunct(tokens[i]))
    if (t in RELATIVE) return { date: addDays(today, RELATIVE[t]), tokenIdx: [i] }

    const wd = WEEKDAYS.indexOf(t)
    if (wd !== -1) {
      const back = (dow(today) - wd + 7) % 7
      const prev = i > 0 ? normalize(tokens[i - 1]) : ''
      return { date: addDays(today, -back), tokenIdx: prev === 'el' ? [i - 1, i] : [i] }
    }

    const m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/)
    if (m) {
      const day = Number(m[1])
      const month = Number(m[2])
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        let year = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : Number(today.slice(0, 4))
        let date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        if (!m[3] && date > today) {
          year -= 1
          date = `${year}-${date.slice(5)}`
        }
        return { date, tokenIdx: [i] }
      }
    }
  }
  return { date: today, tokenIdx: [] }
}
