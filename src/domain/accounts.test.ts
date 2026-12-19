import { mkMov } from '../test/factories'
import { accountBalance, balanceText, balanceTotals, isSeed, parseBalance, sortAccounts } from './accounts'
import { findAccount } from './parser/findAccount'
import { seedAccount } from './seed'
import type { Account, Transfer } from './types'

const TODAY = '2026-12-19'
const acc = (id: string, type: Account['type'] = 'cash', p: Partial<Account> = {}): Account =>
  ({ id, householdId: 'h', createdAt: '2026-01-01', updatedAt: '', deletedAt: null, name: id, type, initialCents: 0, ...p })
const pass = (fromAccountId: string, toAccountId: string, amountCents: number, p: Partial<Transfer> = {}): Transfer =>
  ({ id: `${fromAccountId}${toAccountId}${amountCents}`, householdId: 'h', createdAt: '', updatedAt: '', deletedAt: null, fromAccountId, toAccountId, amountCents, date: TODAY, ...p })

test('saldo: inicial + ingresos − gastos ± pases, sin borrados, ajenos ni futuros', () => {
  const ms = [
    mkMov({ accountId: 'Banco', categoryId: 'c', kind: 'income', amountCents: 5000 }),
    mkMov({ accountId: 'Banco', categoryId: 'c', amountCents: 1200 }),
    mkMov({ accountId: 'Banco', categoryId: 'c', amountCents: 999, deletedAt: 'x' }),
    mkMov({ accountId: 'Banco', categoryId: 'c', amountCents: 999, date: '2026-12-20' }),
    mkMov({ accountId: 'Yape', categoryId: 'c', amountCents: 999 }),
  ]
  const ts = [pass('Banco', 'Yape', 300), pass('Yape', 'Banco', 50), pass('Banco', 'Yape', 999, { deletedAt: 'x' }), pass('Banco', 'Yape', 998, { date: '2026-12-20' })]
  expect(accountBalance(acc('Banco', 'bank', { initialCents: 10000 }), ms, ts, TODAY)).toBe(10000 + 5000 - 1200 - 300 + 50)
})

test('pasar dinero no cambia el total, y pagar la tarjeta baja lo que se debe', () => {
  const [banco, visa] = [acc('Banco', 'bank', { initialCents: 100000 }), acc('Visa', 'card', { initialCents: -30000 })]
  const rows = (ts: Transfer[]) => [banco, visa].map(account => ({ account, cents: accountBalance(account, [], ts, TODAY) }))
  expect(balanceTotals(rows([]))).toEqual({ haveCents: 100000, oweCents: 30000 })
  const after = rows([pass('Banco', 'Visa', 30000)])
  expect(balanceTotals(after)).toEqual({ haveCents: 70000, oweCents: 0 })
  expect(rows([]).map(balanceText)).toEqual(['Banco: S/ 1,000.00', 'Visa: debes S/ 300.00'])
})

test('la principal es la de marca más reciente; sin marcas, la más antigua', () => {
  const list = [acc('Yape', 'wallet', { createdAt: '2026-03-01' }), acc('Banco', 'bank', { createdAt: '2026-02-01' }), acc('Efectivo')]
  expect(sortAccounts(list).map(a => a.name)).toEqual(['Efectivo', 'Banco', 'Yape'])
  const marked = list.map(a => (a.id === 'Yape' ? { ...a, mainAt: '2026-12-02' } : a.id === 'Banco' ? { ...a, mainAt: '2026-12-01' } : a))
  expect(sortAccounts(marked).map(a => a.name)).toEqual(['Yape', 'Efectivo', 'Banco'])
})

test('reconoce la cuenta inicial sin configurar', () => {
  const s = seedAccount('h', 'x')
  expect(isSeed(s)).toBe(true)
  expect(isSeed({ ...s, name: 'Efectivo' })).toBe(false)
  expect(isSeed({ ...s, initialCents: 100 })).toBe(false)
})

test.each([['0', 0], ['S/ 0.00', 0], ['180', 18000], ['2,300.50', 230050], ['', null], ['-20', null], ['hola', null]])('saldo escrito "%s"', (s, n) =>
  expect(parseBalance(s)).toBe(n))

describe('findAccount', () => {
  const accounts = [acc('Efectivo'), acc('BCP', 'bank'), acc('Yape', 'wallet'), acc('Visa', 'card'), acc('BCP sueldo', 'bank')]
  test.each([
    ['50 soles en comida con Yape', 'Yape', '50 soles en comida'],
    ['con yape 50 comida', 'Yape', '50 comida'],
    ['taxi 15 en efectivo', 'Efectivo', 'taxi 15'],
    ['luz 120 con mi tarjeta de débito', 'BCP', 'luz 120'],
    ['cena 80 con la tarjeta', 'Visa', 'cena 80'],
    ['cena 80 con visa.', 'Visa', 'cena 80'],
    ['pensión 850 desde el BCP sueldo', 'BCP sueldo', 'pensión 850'],
    ['pensión 850 por transferencia', 'BCP', 'pensión 850'],
    ['yapeé 20 a Juan', 'Yape', 'yapeé 20 a Juan'],
    ['me yapearon 50', 'Yape', 'me yapearon 50'],
    ['50 soles en comida', null, '50 soles en comida'],
    ['pagué 300 de la tarjeta', null, 'pagué 300 de la tarjeta'],
    ['30 menú con plin', null, '30 menú'],
  ])('%s', (text, id, rest) => expect(findAccount(text, accounts)).toEqual({ accountId: id, text: rest }))
})
