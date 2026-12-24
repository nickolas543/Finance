import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { pinPending, pushPin, syncPin } from '../data/pin'
import { guardRepo } from '../data/readOnly'
import type { CloudClient } from '../data/supabase'
import { adoptHousehold, createSync, dedupeAccounts, dedupeCategories, pendingCount, resetLocal, type RemoteStore, type Sync } from '../data/sync'
import { planOf, type Access, type Plan } from '../domain/access'
import { cancelNativeReminders } from '../notify/native'
import { enableReminders, type ReminderResult } from '../push/subscribe'
import { AppProvider, useApp } from './AppContext'
import { Activation } from './components/Activation'
import { Login } from './Login'
import { t } from '../i18n'

export type SyncState = 'ok' | 'syncing' | 'offline' | 'error'
type CloudCtx = {
  state: SyncState
  email: string
  /** null mientras no se conozca (por ejemplo, la primera vez sin internet). */
  plan: Plan | null
  syncNow: () => void
  /** 'pending': hay registros sin subir y no se cerró la sesión. */
  signOut: () => Promise<'ok' | 'pending'>
  redeem: (code: string) => Promise<void>
  deleteAccount: (password: string) => Promise<void>
  /** Falla con el código de error si la contraseña no es la de la cuenta. */
  checkPassword: (password: string) => Promise<void>
  enableReminders: () => Promise<ReminderResult>
} | null

const Ctx = createContext<CloudCtx>(null)
/** Estado de la nube; null si la app funciona solo en este equipo. */
export const useCloud = () => useContext(Ctx)

const INTERVAL_MS = 60_000
/** Espera breve para juntar varios cambios seguidos en una sola subida. */
const UPLOAD_DELAY_MS = 1200

const expired = (a: Access | null) => a !== null && planOf(a).kind === 'expired'

type Props = { cloud: CloudClient | null; store: RemoteStore | null; children: ReactNode }

export function CloudGate({ cloud, store, children }: Props) {
  const app = useApp()
  const { db, repo } = app
  const [email, setEmail] = useState<string | null | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [state, setState] = useState<SyncState>('syncing')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [blocked, setBlocked] = useState(false)
  const sync = useRef<Sync | null>(null)
  const runRef = useRef<() => Promise<void>>(async () => {})
  const access = useRef<Access | null>(null)
  const pending = useLiveQuery(() => pendingCount(db), [db]) ?? 0
  const guarded = useMemo(() => ({ ...app, repo: guardRepo(repo, () => expired(access.current), () => setBlocked(true)) }), [app, repo])

  useEffect(() => {
    if (!cloud) return
    void (async () => {
      // Un equipo que ya entró abre con lo guardado, sin esperar a internet; la sesión se revisa después.
      const known = (await db.meta.get('email'))?.value as string | undefined
      setEmail(known ?? (await cloud.sessionEmail().catch(() => null)))
    })()
  }, [cloud, db])

  /** Vacía el equipo para que la próxima persona que entre no vea nada de esta cuenta. */
  const leave = useCallback(async () => {
    await cancelNativeReminders().catch(() => {})
    await resetLocal(db)
    access.current = null
    setPlan(null)
    setBlocked(false)
    setReady(false)
    setEmail(null)
  }, [db])

  useEffect(() => {
    if (!cloud || !store || !email) return
    let stop = false
    const s = createSync(db, store, () => !expired(access.current))
    sync.current = s

    const applyAccess = (a: Access) => {
      access.current = a
      setPlan(planOf(a))
    }
    const loadAccess = async () => {
      const a = await cloud.access()
      if (stop) return
      await db.meta.put({ key: 'access', value: a })
      applyAccess(a)
    }

    /** Si la sesión se cerró desde otro equipo (al cambiar la contraseña), pide entrar de nuevo; los datos quedan. */
    const signedIn = async (): Promise<boolean> => {
      if (await cloud.sessionEmail()) return true
      if (stop) return false
      await db.meta.delete('email')
      setReady(false)
      setEmail(null)
      return false
    }

    /** Si la cuenta se eliminó desde otro equipo, también se vacía este (y devuelve true). */
    const failed = async (): Promise<boolean> => {
      if (stop) return false
      if (navigator.onLine && (await cloud.accountGone().catch(() => false))) {
        await cloud.signOut().catch(() => {})
        await leave()
        return true
      }
      if (!stop) setState(navigator.onLine ? 'error' : 'offline')
      return false
    }

    const run = async () => {
      if (!navigator.onLine) return setState('offline')
      setState('syncing')
      try {
        if (!(await signedIn())) return
        await loadAccess()
        await pushPin(db, cloud)
        await s.syncOnce()
        if (!stop) setState('ok')
      } catch {
        await failed()
      }
    }
    runRef.current = run

    void (async () => {
      // Último plan conocido, para cuando no hay internet.
      const saved = (await db.meta.get('access'))?.value as Access | undefined
      if (saved && !stop) applyAccess(saved)
      const [known, pin] = await db.meta.bulkGet(['email', 'pin'])
      if (known?.value === email && pin) {
        if (stop) return
        setReady(true)
        if (!navigator.onLine) return setState('offline')
      }
      // Sin PIN en el equipo se espera antes de mostrar la app: si no, pediría crear uno que ya existe.
      const pinReady = syncPin(db, cloud).catch(() => {})
      try {
        if (!(await signedIn())) return
        const localId = (await db.meta.get('householdId'))?.value as string
        const hid = await cloud.joinHousehold(localId)
        await adoptHousehold(db, hid)
        await loadAccess()
        await s.syncOnce()
        if ((await db.categories.count()) === 0) {
          await repo.ensureSeed(hid)
          await s.syncOnce()
        }
        if (!expired(access.current) && (await dedupeCategories(repo)) + (await dedupeAccounts(repo)) > 0) await s.syncOnce()
        await pinReady
        if (stop) return
        await db.meta.put({ key: 'email', value: email })
        setState('ok')
      } catch {
        await pinReady
        if (await failed()) return
      }
      if (!stop) setReady(true)
    })()

    const timer = setInterval(() => void run(), INTERVAL_MS)
    const onOnline = () => void run()
    // Al volver a la app se ponen al día los datos anotados en otros equipos.
    const onShow = () => {
      if (document.visibilityState === 'visible') void run()
    }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onShow)
    return () => {
      stop = true
      clearInterval(timer)
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [cloud, store, email, db, repo, leave])

  // Cada registro se sube apenas se guarda, sin esperar al minuto.
  useEffect(() => {
    if (!ready || pending === 0) return
    const t = setTimeout(() => void runRef.current(), UPLOAD_DELAY_MS)
    return () => clearTimeout(t)
  }, [ready, pending])

  if (!cloud || !store) return <>{children}</>
  if (email === undefined) return <p className="loading boot">{t('Cargando…')}</p>
  if (email === null) return <Login cloud={cloud} onDone={setEmail} />
  if (!ready) return <p className="loading boot">{t('Preparando tus datos…')}</p>

  const value: CloudCtx = {
    state,
    email,
    plan,
    syncNow: () => void runRef.current(),
    signOut: async () => {
      if ((await pendingCount(db)) > 0 && !expired(access.current)) {
        await sync.current?.syncOnce().catch(() => {})
        if ((await pendingCount(db)) > 0) return 'pending'
      }
      await pushPin(db, cloud).catch(() => {})
      if (await pinPending(db)) return 'pending'
      await cloud.signOut()
      await leave()
      return 'ok'
    },
    redeem: async code => {
      await cloud.redeem(code)
      setBlocked(false)
      await runRef.current()
    },
    deleteAccount: async password => {
      await cloud.deleteAccount(email, password)
      await leave()
    },
    checkPassword: password => cloud.signIn(email, password),
    enableReminders: async () =>
      enableReminders({
        save: row => cloud.savePushSubscription(row),
        householdId: (await db.meta.get('householdId'))?.value as string,
        vapidKey: import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '',
      }),
  }
  return (
    <Ctx.Provider value={value}>
      <AppProvider value={guarded}>{children}</AppProvider>
      {blocked && <Activation onClose={() => setBlocked(false)} />}
    </Ctx.Provider>
  )
}
