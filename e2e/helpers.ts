import type { Page } from '@playwright/test'

/** Crea el PIN 1111 (o lo ingresa si ya existe). */
export async function unlock(page: Page, path = '/') {
  await page.goto(path)
  const title = page.getByRole('heading', { level: 1 })
  await title.waitFor()
  const one = page.getByRole('button', { name: '1', exact: true })
  const creating = (await title.textContent())?.startsWith('Crea')
  for (let i = 0; i < 4; i++) await one.click()
  if (creating) {
    await page.getByRole('heading', { name: 'Repite tu PIN' }).waitFor()
    for (let i = 0; i < 4; i++) await one.click()
  }
  await page.getByRole('navigation').waitFor()
}

/** Escenario pesado: 12 categorías con gasto, 7 deudas y 10 pagos. */
export async function seedHeavyScenario(page: Page) {
  await page.evaluate(async () => {
    type Repo = { all: (t: string) => Promise<{ id: string; kind: string; name: string }[]>; put: (t: string, r: object) => Promise<{ id: string }> }
    const { repo, today } = (window as unknown as { __finanzas: { repo: Repo; today: () => string } }).__finanzas
    const t = today()
    for (const name of ['Mascotas', 'Ropa', 'Regalos']) {
      await repo.put('categories', { name, icon: '•', color: '#888', kind: 'expense', keywords: [] })
    }
    const cats = (await repo.all('categories')).filter(c => c.kind === 'expense')
    const acc = (await repo.all('accounts'))[0].id
    for (const inc of (await repo.all('categories')).filter(c => c.kind === 'income'))
      await repo.put('movements', { kind: 'income', amountCents: 520000, date: t, categoryId: inc.id, accountId: acc, description: 'Sueldo', rawText: null, source: 'form', debtPaymentId: null, billId: null })
    let i = 1
    for (const c of cats) {
      await repo.put('movements', { kind: 'expense', amountCents: 10000 * i++, date: t, categoryId: c.id, accountId: acc, description: c.name, rawText: null, source: 'form', debtPaymentId: null, billId: null })
    }
    for (let d = 1; d <= 7; d++) {
      await repo.put('debts', { counterparty: `Acreedor con nombre largo ${d}`, direction: 'i_owe', originalCents: 100000 * d, interestPct: null, startDate: '2026-01-01', dueDate: null, installments: null })
    }
    for (let b = 1; b <= 10; b++) {
      const due = new Date(Date.parse(t) + b * 2 * 86400000).toISOString().slice(0, 10)
      await repo.put('bills', { concept: `Pago mensual número ${b}`, amountCents: 5000 * b, categoryId: cats[0].id, dueDate: due, recurrence: 'monthly', anchorDay: Number(due.slice(8)), remindDays: [3, 1, 0], status: 'pending' })
    }
  })
}
