import { t, tk } from '../i18n'
import type { ISODate } from './dates'
import { formatPEN, parseAmountToCents, sumCents } from './money'
import { normalize } from './parser/normalize'
import type { Account, Movement, Transfer } from './types'

export const ACCOUNT_TYPES: [Account['type'], string][] = [
  ['cash', tk('Efectivo')],
  ['bank', tk('Banco o tarjeta de débito')],
  ['wallet', tk('Yape, Plin u otra billetera')],
  ['card', tk('Tarjeta de crédito')],
]
const TYPE_ORDER = ACCOUNT_TYPES.map(([t]) => t)

/** Nombre de la cuenta que se crea sola al instalar. */
export const SEED_NAME = 'Principal'

/** La cuenta que nació con la app y que nadie configuró todavía. */
export const isSeed = (a: Account) => (a.name === SEED_NAME || a.name === t(SEED_NAME)) && a.type === 'cash' && a.initialCents === 0 && !a.mainAt

/** La principal primero (marca más reciente; si no hay, la más antigua) y el resto por tipo y nombre. */
export function sortAccounts(accounts: readonly Account[]): Account[] {
  const oldest = [...accounts].sort((a, b) => (b.mainAt ?? '').localeCompare(a.mainAt ?? '') || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
  const main = oldest[0]
  return oldest.sort(
    (a, b) =>
      Number(b === main) - Number(a === main) ||
      TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) ||
      a.name.localeCompare(b.name, 'es'),
  )
}

/** Saldo a la fecha: lo inicial, más lo que entró, menos lo que salió. En una tarjeta de crédito, lo que se debe es negativo. */
export function accountBalance(a: Account, ms: readonly Movement[], ts: readonly Transfer[], today: ISODate): number {
  let cents = a.initialCents
  for (const m of ms) {
    if (m.accountId !== a.id || m.deletedAt !== null || m.date > today) continue
    cents += m.kind === 'income' ? m.amountCents : -m.amountCents
  }
  for (const t of ts) {
    if (t.deletedAt !== null || t.date > today) continue
    if (t.toAccountId === a.id) cents += t.amountCents
    if (t.fromAccountId === a.id) cents -= t.amountCents
  }
  return cents
}

export type Balance = { account: Account; cents: number }

/** Lo que se tiene (sin tarjetas de crédito) y lo que se debe en tarjetas. */
export function balanceTotals(rows: readonly Balance[]): { haveCents: number; oweCents: number } {
  const [cards, rest] = [rows.filter(r => r.account.type === 'card'), rows.filter(r => r.account.type !== 'card')]
  return { haveCents: sumCents(rest.map(r => r.cents)), oweCents: sumCents(cards.map(r => Math.max(0, -r.cents))) }
}

/** "Yape: S/ 45.00" o, en una tarjeta de crédito, "Visa: debes S/ 300.00". */
export function balanceText({ account, cents }: Balance): string {
  return account.type === 'card' && cents < 0 ? `${account.name}: debes ${formatPEN(-cents)}` : `${account.name}: ${formatPEN(cents)}`
}

/** Saldo escrito a mano: admite 0, que como gasto no es válido. */
export function parseBalance(input: string): number | null {
  if (/^\s*(s\/)?\s*0+([.,]0*)?\s*$/i.test(input)) return 0
  return input.includes('-') ? null : parseAmountToCents(input)
}

export const sameName = (a: string, b: string) => normalize(a.trim()) === normalize(b.trim())
