import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { CloudClient } from '../data/supabase'
import { adoptHousehold, createSync, dedupeCategories, type RemoteStore, type Sync } from '../data/sync'
import { enableReminders, type ReminderResult } from '../push/subscribe'
import { useApp } from './AppContext'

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

function Login({ cloud, onDone }: { cloud: CloudClient; onDone: (email: string) => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await cloud.sendCode(email.trim())
      setStep('code')
    } catch {
      setError('No se pudo enviar el código. Revisa el correo y tu conexión.')
    } finally {
      setBusy(false)
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await cloud.verifyCode(email.trim(), code.trim())
      onDone(email.trim())
    } catch {
      setError('El código no es válido o ya venció. Pide uno nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="pin" style={{ maxWidth: 420, margin: '0 auto' }}>
      <h1 className="pin__title">Finanzas Claras</h1>
      <p className="muted" style={{ textAlign: 'center', margin: 0 }}>
        Entra una sola vez con tu correo. Así tus datos quedan respaldados y se ven igual en el celular y en la PC.
      </p>
      {step === 'email' ? (
        <form onSubmit={send} style={{ width: '100%' }}>
          <label className="field"><span>Tu correo</span><input className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <button type="submit" className="btn btn--primary btn--block" disabled={busy || !email.includes('@')}>Enviarme un código</button>
        </form>
      ) : (
        <form onSubmit={verify} style={{ width: '100%' }}>
          <p>Te enviamos un código a <b>{email}</b>.</p>
          <label className="field"><span>Código de 6 dígitos</span><input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value)} autoFocus /></label>
          <button type="submit" className="btn btn--primary btn--block" disabled={busy || code.trim().length !== 6}>Entrar</button>
          <button type="button" className="btn btn--block" style={{ marginTop: '0.5rem' }} onClick={() => setStep('email')}>Cambiar correo</button>
        </form>
      )}
      <p className="pin__error" role="alert">{error}</p>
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
