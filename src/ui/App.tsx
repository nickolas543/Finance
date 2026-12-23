import { useEffect, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BrowserRouter, Route, Routes } from 'react-router'
import { v4 as uuid } from 'uuid'
import { FinanzasDB } from '../data/db'
import { savePin } from '../data/pin'
import { createRepo } from '../data/repo'
import { createRemoteParse } from '../data/remoteParse'
import { getSupabase, supabaseCloud, supabaseInvokeParse, supabaseStore } from '../data/supabase'
import { todayLima } from '../domain/dates'
import type { StoredPin } from '../security/pin'
import { AppProvider, useApp, type AppCtx } from './AppContext'
import { CloudGate, useCloud } from './CloudGate'
import { Layout, More } from './Layout'
import { PinGate } from './PinGate'
import { useLang } from './components/LangPicker'
import { appRoutes, preloadScreens } from './routes'
import { t } from '../i18n'

const db = new FinanzasDB()
const ctx: AppCtx = { db, repo: createRepo(db), today: () => todayLima() }
const sb = getSupabase()
const cloud = sb ? supabaseCloud(sb) : null
const store = sb ? supabaseStore(sb) : null
// Respaldo con IA solo si hay nube configurada (la función exige sesión iniciada).
const remoteParse = sb ? createRemoteParse(supabaseInvokeParse(sb)) : undefined

/** Va dentro de CloudGate: lee el PIN cuando ya llegó el de la cuenta. */
function Locked({ children }: { children: ReactNode }) {
  const { db } = useApp()
  const cloud = useCloud()
  const pin = useLiveQuery(async () => (await db.meta.get('pin')) ?? null, [db])
  if (pin === undefined) return <p className="loading boot">{t('Cargando…')}</p>
  return (
    <PinGate
      stored={(pin?.value as StoredPin) ?? null}
      onCreate={s => void savePin(db, s).then(() => cloud?.syncNow())}
      recovery={cloud ? { check: cloud.checkPassword, signOut: cloud.signOut } : undefined}
    >
      {children}
    </PinGate>
  )
}

function Boot() {
  const { db, repo } = useApp()
  // Al cambiar de idioma todo se vuelve a dibujar; las pantallas se rearman sin pedir el PIN otra vez.
  const lang = useLang()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void (async () => {
      const h = await db.meta.get('householdId')
      await repo.ensureSeed((h?.value as string) ?? uuid())
      await repo.purgeTrash(todayLima())
      setReady(true)
    })()
  }, [db, repo])

  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(preloadScreens, 2500)
    return () => clearTimeout(timer)
  }, [ready])

  if (!ready) return <p className="loading boot">{t('Cargando…')}</p>

  return (
    <CloudGate cloud={cloud} store={store}>
      <Locked>
        <Routes key={lang}>
          <Route element={<Layout />}>
            {appRoutes(remoteParse)}
            <Route path="mas" element={<More />} />
          </Route>
        </Routes>
      </Locked>
    </CloudGate>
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
