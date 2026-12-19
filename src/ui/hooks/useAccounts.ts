import { accountBalance, isSeed, sortAccounts, type Balance } from '../../domain/accounts'
import type { Account, Movement, Transfer } from '../../domain/types'
import { useApp, useRows } from '../AppContext'

/** Cuentas con su saldo de hoy, la principal primero; undefined mientras carga. */
export function useAccounts(): { rows: Balance[]; configured: boolean } | undefined {
  const { today } = useApp()
  const accounts = useRows<Account>('accounts')
  const movements = useRows<Movement>('movements')
  const transfers = useRows<Transfer>('transfers')
  if (!accounts || !movements || !transfers) return undefined
  return {
    rows: sortAccounts(accounts).map(account => ({ account, cents: accountBalance(account, movements, transfers, today()) })),
    configured: accounts.some(a => !isSeed(a)),
  }
}

/** Cuentas para elegir con cuál se pagó; vacío si solo hay una y no hay nada que elegir. */
export function useAccountChoices(): Account[] {
  const accounts = useRows<Account>('accounts') ?? []
  return accounts.length > 1 ? sortAccounts(accounts) : []
}
