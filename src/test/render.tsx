import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { FinanzasDB } from '../data/db'
import { createRepo } from '../data/repo'
import type { Bill, Category, Debt, DebtPayment, Movement } from '../domain/types'
import { AppProvider, type AppCtx } from '../ui/AppContext'

export const TEST_TODAY = '2026-12-17'

export async function setupDb(today = TEST_TODAY): Promise<AppCtx & { cat: (name: string) => Promise<Category> }> {
  const db = new FinanzasDB(`t-${Math.random()}`)
  const repo = createRepo(db, () => `${today}T12:00:00.000Z`)
  await repo.ensureSeed('h1')
  const cat = async (name: string) => (await repo.all<Category>('categories')).find(c => c.name === name)!
  return { db, repo, today: () => today, cat }
}

export function renderWith(ctx: AppCtx, ui: ReactNode, path = '/') {
  return render(
    <AppProvider value={ctx}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </AppProvider>,
  )
}

/** Escenario típico de diciembre 2026: ingresos 3,000; gastos 2,500; deuda 700; pensión vence en 2 días. */
export async function seedScenario(ctx: Awaited<ReturnType<typeof setupDb>>) {
  const { repo, cat } = ctx
  const acc = (await repo.all<{ id: string }>('accounts'))[0].id
  const mov = async (kind: 'income' | 'expense', cents: number, name: string, date = '2026-12-10') =>
    repo.put<Movement>('movements', {
      kind, amountCents: cents, date, categoryId: (await cat(name)).id, accountId: acc, description: name,
      rawText: null, source: 'form', debtPaymentId: null, billId: null,
    })
  await mov('income', 300000, 'Sueldo')
  await mov('expense', 90000, 'Comida')
  await mov('expense', 70000, 'Casa y servicios')
  await mov('expense', 40000, 'Transporte')
  await mov('expense', 30000, 'Salud')
  await mov('expense', 20000, 'Otros')
  await mov('expense', 76271, 'Comida', '2026-11-10')
  const debt = await repo.put<Debt>('debts', {
    counterparty: 'Banco', direction: 'i_owe', originalCents: 100000, interestPct: null, startDate: '2026-01-01', dueDate: '2027-06-30', installments: 10,
  })
  await repo.put<DebtPayment>('debtPayments', { debtId: debt.id, amountCents: 30000, date: '2026-06-01', accountId: acc })
  await repo.put<Bill>('bills', {
    concept: 'Pensión colegio', amountCents: 85000, categoryId: (await cat('Pensiones')).id, dueDate: '2026-12-19',
    recurrence: 'monthly', anchorDay: 19, remindDays: [3, 1, 0], status: 'pending',
  })
  return { debt }
}
