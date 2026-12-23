import type { Movement } from './types'

/**
 * Los totales de la app siempre van en soles. Un movimiento en dólares guarda sus soles ya convertidos
 * (amountCents) y además los dólares escritos (usdCents); el cambio usado sale de dividirlos.
 */

const usdFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const formatUSD = (cents: number) => `US$ ${usdFormat.format(cents / 100)}`

export const toSoles = (usdCents: number, rate: number) => Math.round(usdCents * rate)

/** Tipo de cambio escrito a mano: "3.48" o "3,48". null si no parece uno. */
export function parseRate(text: string): number | null {
  const s = text.trim().replace(',', '.')
  const n = /^\d{1,2}(\.\d{1,6})?$/.test(s) ? Number(s) : 0
  return n >= 1 && n <= 20 ? n : null
}

/** El cambio con que se guardó, con los menos decimales que devuelven los mismos soles. */
export function rateOf(m: Pick<Movement, 'amountCents' | 'usdCents'>): string {
  if (!m.usdCents) return ''
  const exact = m.amountCents / m.usdCents
  for (let d = 2; d < 6; d++) if (toSoles(m.usdCents, Number(exact.toFixed(d))) === m.amountCents) return exact.toFixed(d)
  return exact.toFixed(6)
}

const SIGN = /(?:\bus\s?|\bu)?\$s?(?=\s|\d|$)/gi
const WORD = /(?<=^|[\s\d])(?:usd|d[oó]lar(?:es)?|dollars?)(?=$|[\s\d.,;])/gi
const SOLES = /s\/|(?:^|[\s\d])(?:sol|soles|lucas)(?=$|[\s.,;])/i

/** "20 dólares taxi", "$20 taxi" → usd y la frase sin la moneda, para que se lea igual que en soles. */
export function findDollars(text: string): { usd: boolean; text: string } {
  if (SOLES.test(text)) return { usd: false, text }
  const clean = text.replace(SIGN, ' ').replace(WORD, ' ')
  return clean === text ? { usd: false, text } : { usd: true, text: clean.replace(/\s+/g, ' ').trim() }
}
