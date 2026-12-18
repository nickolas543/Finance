import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BrowserRouter, Route, Routes } from 'react-router'
import { v4 as uuid } from 'uuid'
import { FinanzasDB } from '../data/db'
import { createRepo } from '../data/repo'
import { todayLima } from '../domain/dates'
import type { StoredPin } from '../security/pin'
import { AppProvider, useApp, type AppCtx } from './AppContext'
import { Layout, More } from './Layout'
import { PinGate } from './PinGate'
import { AppRoutes } from './routes'

const db = new FinanzasDB()
const ctx: AppCtx = { db, repo: createRepo(db), today: () => todayLima() }

function Boot() {
  const { db, repo } = useApp()
  const [ready, setReady] = useState(false)
  const pin = useLiveQuery(async () => (await db.meta.get('pin')) ?? null, [])

  useEffect(() => {
    void (async () => {
      const h = await db.meta.get('householdId')
      await repo.ensureSeed((h?.value as string) ?? uuid())
      await repo.purgeTrash(todayLima())
      setReady(true)
    })()
  }, [db, repo])

  if (!ready || pin === undefined) return <p className="loading">Cargando…</p>

  return (
    <PinGate stored={(pin?.value as StoredPin) ?? null} onCreate={s => void db.meta.put({ key: 'pin', value: s })}>
      <Routes>
        <Route element={<Layout />}>
          {AppRoutes}
          <Route path="mas" element={<More />} />
        </Route>
      </Routes>
    </PinGate>
  )
}

export default function App() {
  return (
    <AppProvider value={ctx}>
      <BrowserRouter>
        <Boot />
      </BrowserRouter>
    </AppProvider>
  )
}

// Solo en desarrollo: acceso para pruebas de punta a punta (no existe en producción).
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__finanzas = ctx
