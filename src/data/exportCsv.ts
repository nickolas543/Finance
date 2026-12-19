import type { Account, Bill, Category, Debt, DebtPayment, Movement, Transfer } from '../domain/types'
import { debtBalance } from '../domain/debts'
import type { Repo } from './repo'

const soles = (cents: number) => (cents / 100).toFixed(2)

/** Evita que Excel ejecute como fórmula un texto que empieza con = + - @. */
export function csvCell(v: string | number): string {
  let s = String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Todos los datos de la casa en un CSV que abre Excel. */
export async function exportCsv(repo: Repo): Promise<string> {
  const cats = new Map((await repo.all<Category>('categories', { includeDeleted: true })).map(c => [c.id, c.name]))
  const movs = (await repo.all<Movement>('movements')).sort((a, b) => a.date.localeCompare(b.date))
  const accounts = new Map((await repo.all<Account>('accounts', { includeDeleted: true })).map(a => [a.id, a.name]))
  const pays = await repo.all<DebtPayment>('debtPayments')
  const rows: (string | number)[][] = [
    ['Registro', 'Fecha', 'Tipo', 'Categoría', 'Descripción', 'Monto (S/)', 'Pendiente (S/)', 'Cuenta'],
    ...movs.map(m => ['Movimiento', m.date, m.kind === 'income' ? 'Ingreso' : 'Gasto', cats.get(m.categoryId) ?? '', m.description, soles(m.amountCents), '', accounts.get(m.accountId) ?? '']),
    ...(await repo.all<Transfer>('transfers')).map(t => ['Pase entre cuentas', t.date, '', '', `A ${accounts.get(t.toAccountId) ?? ''}`, soles(t.amountCents), '', accounts.get(t.fromAccountId) ?? '']),
    ...(await repo.all<Debt>('debts')).map(d => ['Deuda', d.startDate, d.direction === 'i_owe' ? 'Debo' : 'Me deben', '', d.counterparty, soles(d.originalCents), soles(debtBalance(d, pays)), '']),
    ...(await repo.all<Bill>('bills')).map(b => ['Pago programado', b.dueDate, b.status === 'paid' ? 'Pagado' : 'Pendiente', cats.get(b.categoryId) ?? '', b.concept, soles(b.amountCents), '', '']),
  ]
  // BOM para que Excel reconozca las tildes.
  return '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')
}
