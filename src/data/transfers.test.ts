import { accountBalance, isSeed, sortAccounts } from '../domain/accounts'
import type { Account, Movement, Transfer } from '../domain/types'
import { setupDb, seedScenario, TEST_TODAY } from '../test/render'
import { exportCsv } from './exportCsv'
import type { Repo } from './repo'
import { dedupeAccounts } from './sync'

async function balances(repo: Repo): Promise<Record<string, number>> {
  const [ms, ts] = [await repo.all<Movement>('movements'), await repo.all<Transfer>('transfers')]
  return Object.fromEntries(sortAccounts(await repo.all<Account>('accounts')).map(a => [a.name, accountBalance(a, ms, ts, TEST_TODAY)]))
}
const START = { cash: 18000, bank: 230000, wallet: 9500, card: null }

test('empezar deja los saldos de hoy aunque ya hubiera movimientos, sin crear ninguno', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  const before = await ctx.repo.all<Movement>('movements')
  await ctx.repo.startAccounts({ ...START, card: 30000 }, TEST_TODAY)
  expect(await balances(ctx.repo)).toEqual({ Efectivo: 18000, Banco: 230000, Yape: 9500, 'Tarjeta de crédito': -30000 })
  expect(await ctx.repo.all<Movement>('movements')).toEqual(before)
})

test('gastar, pagar y abonar bajan la cuenta elegida; sin elegir, la principal', async () => {
  const { repo, cat } = await setupDb()
  const { debt } = await seedScenario({ repo, cat } as Awaited<ReturnType<typeof setupDb>>)
  await repo.startAccounts(START, TEST_TODAY)
  const id = async (n: string) => (await repo.all<Account>('accounts')).find(a => a.name === n)!.id
  const bill = (await repo.all<{ id: string }>('bills'))[0]
  const spend = { kind: 'expense' as const, amountCents: 5000, categoryId: (await cat('Comida')).id, description: 'x', date: TEST_TODAY }
  await repo.saveQuickEntry({ ...spend, accountId: await id('Yape') }, 'x')
  await repo.saveQuickEntry(spend, 'x')
  await repo.payBill(bill.id, TEST_TODAY, await id('Banco'))
  await repo.addDebtPayment(debt.id, 10000, TEST_TODAY, await id('Banco'))
  expect(await balances(repo)).toEqual({ Efectivo: 13000, Banco: 230000 - 85000 - 10000, Yape: 4500 })
})

test('corregir un saldo no toca los movimientos y lo siguiente se descuenta de ahí', async () => {
  const { repo, cat } = await setupDb()
  await repo.startAccounts(START, TEST_TODAY)
  const yape = (await repo.all<Account>('accounts')).find(a => a.name === 'Yape')!
  await repo.setBalance(yape, 0, TEST_TODAY)
  expect((await balances(repo)).Yape).toBe(0)
  await repo.saveQuickEntry({ kind: 'income', amountCents: 700, categoryId: (await cat('Sueldo')).id, description: 'x', date: TEST_TODAY, accountId: yape.id }, 'x')
  expect((await balances(repo)).Yape).toBe(700)
  expect(await repo.all('movements')).toHaveLength(1)
})

test('el CSV dice la cuenta de cada movimiento e incluye los pases', async () => {
  const { repo, cat } = await setupDb()
  await repo.startAccounts(START, TEST_TODAY)
  const [efectivo, banco] = sortAccounts(await repo.all<Account>('accounts'))
  await repo.saveQuickEntry({ kind: 'expense', amountCents: 5000, categoryId: (await cat('Comida')).id, description: 'menú', date: TEST_TODAY }, 'x')
  await repo.put<Transfer>('transfers', { fromAccountId: banco.id, toAccountId: efectivo.id, amountCents: 20000, date: TEST_TODAY })
  const csv = await exportCsv(repo)
  expect(csv).toContain('Movimiento,2026-12-17,Gasto,Comida,menú,50.00,,Efectivo')
  expect(csv).toContain('Pase entre cuentas,2026-12-17,,,A Efectivo,200.00,,Banco')
})

describe('dedupeAccounts', () => {
  const seed = (p: Partial<Account> = {}) => ({ name: 'Principal', type: 'cash' as const, initialCents: 0, ...p })
  const spendOn = async (repo: Repo, accountId: string, amountCents: number) =>
    repo.put<Movement>('movements', { kind: 'expense', amountCents, date: TEST_TODAY, categoryId: 'c', accountId, description: '', rawText: null, source: 'form', debtPaymentId: null, billId: null })

  test('la cuenta inicial de otro equipo se une a la principal ya configurada', async () => {
    const { repo } = await setupDb()
    await repo.startAccounts(START, TEST_TODAY)
    const extra = await repo.put<Account>('accounts', seed({ createdAt: '2020-01-01T00:00:00.000Z' } as Partial<Account>))
    await spendOn(repo, extra.id, 1000)
    expect(await dedupeAccounts(repo)).toBe(1)
    expect(await balances(repo)).toEqual({ Efectivo: 17000, Banco: 230000, Yape: 9500 })
    expect(await dedupeAccounts(repo)).toBe(0)
  })

  test('dos iniciales sin configurar quedan en una', async () => {
    const { repo } = await setupDb()
    await repo.put<Account>('accounts', seed())
    expect(await dedupeAccounts(repo)).toBe(1)
    const left = await repo.all<Account>('accounts')
    expect(left).toHaveLength(1)
    expect(isSeed(left[0])).toBe(true)
  })

  test('una "Principal" con saldo y otra sin configurar no se enredan', async () => {
    const { repo } = await setupDb()
    const real = await repo.put<Account>('accounts', seed({ initialCents: 5000 }))
    expect(await dedupeAccounts(repo)).toBe(1)
    expect((await repo.all<Account>('accounts')).map(a => a.id)).toEqual([real.id])
  })

  test('cuentas repetidas suman su saldo y un pase entre ellas desaparece', async () => {
    const { repo } = await setupDb()
    await repo.startAccounts(START, TEST_TODAY)
    const bank = (await repo.all<Account>('accounts')).find(a => a.name === 'Banco')!
    const dup = await repo.put<Account>('accounts', { name: 'banco ', type: 'bank', initialCents: 1000, createdAt: '2099-01-01T00:00:00.000Z' } as Parameters<typeof repo.put<Account>>[1])
    await repo.put<Transfer>('transfers', { fromAccountId: dup.id, toAccountId: bank.id, amountCents: 400, date: TEST_TODAY })
    await spendOn(repo, dup.id, 200)
    expect(await dedupeAccounts(repo)).toBe(1)
    expect((await balances(repo)).Banco).toBe(230000 + 1000 - 200)
    expect(await repo.all('transfers')).toHaveLength(0)
  })

  test('una sola cuenta, o varias distintas, no cambian', async () => {
    const { repo } = await setupDb()
    expect(await dedupeAccounts(repo)).toBe(0)
    await repo.startAccounts(START, TEST_TODAY)
    expect(await dedupeAccounts(repo)).toBe(0)
  })
})
