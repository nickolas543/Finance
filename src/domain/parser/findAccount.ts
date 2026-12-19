import type { Account } from '../types'
import { normalize, trimPunct } from './normalize'

const BEFORE = new Set(['con', 'por', 'en', 'desde'])
const FILLER = new Set(['mi', 'el', 'la', 'una'])

/** Formas comunes de nombrar cada tipo de cuenta. */
const ALIASES: [string, Account['type'], name?: string][] = [
  ['efectivo', 'cash'],
  ['yape', 'wallet', 'yape'],
  ['plin', 'wallet', 'plin'],
  ['banco', 'bank'],
  ['debito', 'bank'],
  ['tarjeta de debito', 'bank'],
  ['transferencia', 'bank'],
  ['tarjeta', 'card'],
  ['credito', 'card'],
  ['tarjeta de credito', 'card'],
]

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean)
const clean = (s: string) => normalize(trimPunct(s))

/**
 * Busca con qué cuenta se pagó: "50 en comida con Yape" → la cuenta Yape y la frase sin "con Yape".
 * Si nombra un medio que no está registrado, accountId es null pero igual se quita de la frase,
 * para que "con tarjeta" no se confunda con la categoría Deudas. `accounts` va con la principal primero.
 */
export function findAccount(text: string, accounts: readonly Account[]): { accountId: string | null; text: string } {
  const tokens = words(text)
  const norm = tokens.map(clean)
  const byAlias = (type: Account['type'], name?: string) => accounts.find(a => a.type === type && (!name || normalize(a.name).includes(name)))?.id ?? null
  const labels = [
    ...accounts.map(a => ({ words: words(a.name).map(clean), id: a.id as string | null })),
    ...ALIASES.map(([label, type, name]) => ({ words: words(label), id: byAlias(type, name) })),
  ].sort((a, b) => b.words.length - a.words.length) // estable: a igual largo, gana el nombre propio

  for (let i = 0; i < norm.length; i++) {
    if (!BEFORE.has(norm[i])) continue
    let j = i + 1
    while (FILLER.has(norm[j])) j++
    const hit = labels.find(l => l.words.length > 0 && l.words.every((w, k) => norm[j + k] === w))
    if (hit) return { accountId: hit.id, text: [...tokens.slice(0, i), ...tokens.slice(j + hit.words.length)].join(' ') }
  }
  // "yapeé 20 a Juan", "me yapearon 50"
  const verb = norm.some(w => /^yape(e|o|aron|aste)$/.test(w)) ? 'yape' : norm.some(w => /^pline(e|o|aron|aste)$/.test(w)) ? 'plin' : null
  return { accountId: verb ? byAlias('wallet', verb) : null, text }
}
