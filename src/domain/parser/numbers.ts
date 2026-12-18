import { normalize, trimPunct } from './normalize'

const UNITS: Record<string, number> = {
  cero: 0, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23,
  veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
  cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500,
  seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
}

export function isNumberWord(token: string): boolean {
  const t = normalize(trimPunct(token))
  return t in UNITS || t === 'mil'
}

/**
 * Busca la primera secuencia de números escritos en palabras ("mil doscientos",
 * "treinta y cinco"). Devuelve el valor y los índices de tokens usados.
 * "uno/una" solos no cuentan (suelen ser artículos).
 */
export function wordsToNumber(text: string): { value: number; tokenIdx: number[] } | null {
  const tokens = text.split(/\s+/).map(t => normalize(trimPunct(t)))
  for (let i = 0; i < tokens.length; i++) {
    if (!isNumberWord(tokens[i]) || tokens[i] === 'uno' || tokens[i] === 'una') continue
    let total = 0
    let current = 0
    const used: number[] = []
    let j = i
    for (; j < tokens.length; j++) {
      const t = tokens[j]
      if (t === 'y' && j + 1 < tokens.length && tokens[j + 1] in UNITS && used.length > 0) {
        used.push(j)
        continue
      }
      if (t === 'mil') {
        total += (current || 1) * 1000
        current = 0
      } else if (t in UNITS) {
        current += UNITS[t]
      } else break
      used.push(j)
    }
    return { value: total + current, tokenIdx: used }
  }
  return null
}
