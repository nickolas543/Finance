import type { ISODate } from '../dates'
import { parseAmountToCents } from '../money'
import type { Category, Kind } from '../types'
import { findDate } from './dateWords'
import { containsPhrase, normalize, trimPunct } from './normalize'
import { wordsToNumber } from './numbers'

export type ParsedEntry = {
  kind: Kind
  amountCents: number | null
  categoryId: string | null
  description: string
  date: ISODate
  confidence: number
}

export const CONFIDENCE_THRESHOLD = 0.7

const INCOME_VERBS = ['cobre', 'me pagaron', 'recibi', 'me depositaron', 'ingreso', 'gane', 'vendi', 'me yapearon']

const STOP = new Set([
  'gaste', 'pague', 'compre', 'en', 'de', 'del', 'el', 'la', 'los', 'las', 'me', 'mi', 'mis', 'pagaron', 'cobre',
  'recibi', 'por', 'un', 'una', 'y', 'con', 'soles', 'sol', 'lucas', 's', 's/', 'depositaron', 'yapearon',
])

const NUMERIC = /^(s\/)?\d[\d.,]*$/

function findAmount(tokens: readonly string[], skip: ReadonlySet<number>): { cents: number; tokenIdx: number[] } | null {
  for (let i = 0; i < tokens.length; i++) {
    if (skip.has(i)) continue
    const t = normalize(trimPunct(tokens[i]))
    if (!NUMERIC.test(t)) continue
    const cents = parseAmountToCents(t)
    if (cents !== null) return { cents, tokenIdx: [i] }
  }
  const usable = tokens.map((t, i) => (skip.has(i) ? '_' : t))
  const w = wordsToNumber(usable.join(' '))
  if (w && w.value > 0) return { cents: w.value * 100, tokenIdx: w.tokenIdx }
  return null
}

function findCategory(normText: string, cats: readonly Category[], incomeOnly: boolean): Category | null {
  let best: { cat: Category; len: number } | null = null
  for (const cat of cats) {
    if (cat.deletedAt !== null) continue
    if (incomeOnly && cat.kind !== 'income') continue
    for (const kw of [normalize(cat.name), ...cat.keywords.map(normalize)]) {
      if (kw && containsPhrase(normText, kw) && (!best || kw.length > best.len)) best = { cat, len: kw.length }
    }
  }
  return best?.cat ?? null
}

/** Intérprete local: "ayer 12,50 menú" → gasto de S/ 12.50 en Comida, fecha de ayer. */
export function parseEntry(text: string, cats: readonly Category[], today: ISODate): ParsedEntry {
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  const normText = normalize(text)

  const { date, tokenIdx: dateIdx } = findDate(tokens, today)
  const skip = new Set(dateIdx)
  const amount = findAmount(tokens, skip)
  amount?.tokenIdx.forEach(i => skip.add(i))

  const incomeVerb = INCOME_VERBS.some(v => containsPhrase(normText, v))
  const cat = findCategory(normText, cats, incomeVerb)
  const kind: Kind = incomeVerb ? 'income' : (cat?.kind ?? 'expense')

  const description = tokens
    .filter((t, i) => !skip.has(i) && !STOP.has(normalize(trimPunct(t))) && trimPunct(t) !== '')
    .map(trimPunct)
    .join(' ')

  const found = Number(amount !== null) + Number(cat !== null)
  return {
    kind,
    amountCents: amount?.cents ?? null,
    categoryId: cat?.id ?? null,
    description: description || cat?.name || '',
    date,
    confidence: found / 2,
  }
}
