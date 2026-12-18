import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { FinanzasDB } from '../data/db'
import { createRepo } from '../data/repo'
import type { Category } from '../domain/types'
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
