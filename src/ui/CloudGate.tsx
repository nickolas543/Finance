import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { CloudClient } from '../data/supabase'
import { adoptHousehold, createSync, dedupeCategories, type RemoteStore, type Sync } from '../data/sync'
import { enableReminders, type ReminderResult } from '../push/subscribe'
import { useApp } from './AppContext'
import { Mark } from './components/Icon'

export type SyncState = 'ok' | 'syncing' | 'offline' | 'error'
type CloudCtx = {
  state: SyncState
  email: string
  syncNow: () => void
  signOut: () => Promise<void>
  enableReminders: () => Promise<ReminderResult>
} | null

const Ctx = createContext<CloudCtx>(null)
/** Estado de la nube; null si la app funciona solo en este equipo. */
export const useCloud = () => useContext(Ctx)

const INTERVAL_MS = 60_000

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  user_already_exists: 'Ese correo ya tiene cuenta. Entra con tu contraseña.',
  email_exists: 'Ese correo ya tiene cuenta. Entra con tu contraseña.',
  weak_password: 'La contraseña es muy débil. Usa al menos 8 caracteres.',
  over_request_rate_limit: 'Demasiados intentos. Espera un minuto e inténtalo otra vez.',
  email_not_confirmed: 'Esta cuenta aún no está activada.',
}
const MIN_PASSWORD = 8

function greeting(now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('es-PE', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Lima' }).format(now))
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

function Login({ cloud, onDone }: { cloud: CloudClient; onDone: (email: string) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const signup = mode === 'signup'

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (signup && password !== repeat) return setError('Las contraseñas no coinciden.')
    setBusy(true)
    setError('')
    try {
      const mail = email.trim().toLowerCase()
      await (signup ? cloud.signUp(mail, password) : cloud.signIn(mail, password))
      onDone(mail)
    } catch (err) {
      const code = err instanceof Error ? err.message : ''
      setError(AUTH_ERRORS[code] ?? (navigator.onLine ? 'No se pudo entrar. Inténtalo otra vez.' : 'Sin conexión. Conéctate a internet para entrar la primera vez.'))
    } finally {
      setBusy(false)
    }
  }

  const switchMode = () => {
    setMode(signup ? 'login' : 'signup')
    setError('')
    setRepeat('')
  }
  const valid = email.includes('@') && password.length >= MIN_PASSWORD && (!signup || repeat.length > 0)

  return (
    <main className="auth">
      <p className="auth__brand"><Mark size={32} /> Finance</p>
      <div className="auth__card">
        <h1 className="auth__hello">{signup ? 'Bienvenido' : greeting()}</h1>
        <p className="auth__lead">
          {signup
            ? 'Crea tu cuenta una sola vez. Así tus datos quedan respaldados y se ven igual en el celular y en la PC.'
            : 'Entra con tu correo y contraseña. Solo se pide la primera vez en cada equipo.'}
        </p>
        <form onSubmit={submit}>
          <label className="field"><span>Tu correo</span><input className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label className="field">
            <span>Contraseña</span>
            <input className="input" type={show ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} minLength={MIN_PASSWORD} value={password} onChange={e => setPassword(e.target.value)} required />
          </label>
          {signup && (
            <label className="field">
              <span>Repite la contraseña</span>
              <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)} required />
            </label>
          )}
          <label className="check"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Mostrar contraseña</label>
          {signup && <p className="auth__note">Mínimo {MIN_PASSWORD} caracteres. Guárdala bien: la usarás para entrar en otros equipos.</p>}
          <button type="submit" className="btn btn--primary btn--block" disabled={busy || !valid}>{busy ? 'Un momento…' : signup ? 'Crear cuenta' : 'Entrar'}</button>
          <button type="button" className="btn btn--ghost btn--block" style={{ marginTop: '0.6rem' }} onClick={switchMode}>
            {signup ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'}
          </button>
        </form>
        <p className="pin__error" role="alert">{error}</p>
      </div>
    </main>
  )
}

type Props = { cloud: CloudClient | null; store: RemoteStore | null; children: ReactNode }

export function CloudGate({ cloud, store, children }: Props) {
  const { db, repo } = useApp()
  const [email, setEmail] = useState<string | null | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [state, setState] = useState<SyncState>('syncing')
  const sync = useRef<Sync | null>(null)

  useEffect(() => {
    if (cloud) void cloud.sessionEmail().then(setEmail)
  }, [cloud])

  useEffect(() => {
    if (!cloud || !store || !email) return
    let stop = false
    const s = createSync(db, store)
    sync.current = s

    const run = async () => {
      if (!navigator.onLine) return setState('offline')
      setState('syncing')
      try {
        await s.syncOnce()
        if (!stop) setState('ok')
      } catch {
        if (!stop) setState(navigator.onLine ? 'error' : 'offline')
      }
    }

    void (async () => {
      try {
        const localId = (await db.meta.get('householdId'))?.value as string
        const hid = await cloud.joinHousehold(localId)
        await adoptHousehold(db, hid)
        await s.syncOnce()
        if ((await db.categories.count()) === 0) {
          await repo.ensureSeed(hid)
          await s.syncOnce()
        }
        if ((await dedupeCategories(repo)) > 0) await s.syncOnce()
        setState('ok')
      } catch {
        setState(navigator.onLine ? 'error' : 'offline')
      }
      if (!stop) setReady(true)
    })()

    const timer = setInterval(() => void run(), INTERVAL_MS)
    const onOnline = () => void run()
    window.addEventListener('online', onOnline)
    return () => {
      stop = true
      clearInterval(timer)
      window.removeEventListener('online', onOnline)
    }
  }, [cloud, store, email, db, repo])

  if (!cloud || !store) return <>{children}</>
  if (email === undefined) return <p className="loading">Cargando…</p>
  if (email === null) return <Login cloud={cloud} onDone={setEmail} />
  if (!ready) return <p className="loading">Preparando tus datos…</p>

  const value: CloudCtx = {
    state,
    email,
    syncNow: () => void sync.current?.syncOnce().then(() => setState('ok'), () => setState(navigator.onLine ? 'error' : 'offline')),
    signOut: async () => {
      await cloud.signOut()
      setEmail(null)
    },
    enableReminders: async () =>
      enableReminders({
        save: row => cloud.savePushSubscription(row),
        householdId: (await db.meta.get('householdId'))?.value as string,
        vapidKey: import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '',
      }),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
