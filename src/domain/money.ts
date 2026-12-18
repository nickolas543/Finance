// Montos siempre en céntimos enteros. Nunca sumar soles como float.

const penFormat = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' })

/**
 * Convierte texto como "S/ 1,250.75", "12,50" o "50" a céntimos.
 * Regla de separadores: si el último separador va seguido de exactamente
 * 3 dígitos es de miles; si va seguido de 1–2 dígitos es decimal.
 * Devuelve null si no hay número o el monto es <= 0.
 */
export function parseAmountToCents(input: string): number | null {
  const s = input.toLowerCase().replace(/s\/\s*/g, '').trim()
  const m = s.match(/\d[\d.,]*/)
  if (!m) return null
  const raw = m[0].replace(/[.,]+$/, '')
  const lastSep = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','))
  let intPart = raw
  let decPart = ''
  if (lastSep !== -1) {
    const tail = raw.slice(lastSep + 1)
    if (tail.length === 1 || tail.length === 2) {
      intPart = raw.slice(0, lastSep)
      decPart = tail
    }
  }
  const intDigits = intPart.replace(/[.,]/g, '')
  if (!/^\d+$/.test(intDigits)) return null
  const cents = Number(intDigits) * 100 + Number(decPart.padEnd(2, '0') || '0')
  return cents > 0 ? cents : null
}

export function formatPEN(cents: number): string {
  return penFormat.format(cents / 100).replace(/ /g, ' ')
}

export function sumCents(xs: readonly number[]): number {
  return xs.reduce((a, b) => a + b, 0)
}
