import { useState, type FormEvent } from 'react'
import type { CloudClient } from '../data/supabase'
import { Mark } from './components/Icon'
import { CONTACT_EMAIL, LegalText, type LegalDoc } from './Legal'

export const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  user_already_exists: 'Ese correo ya tiene cuenta. Entra con tu contraseña.',
  email_exists: 'Ese correo ya tiene cuenta. Entra con tu contraseña.',
  weak_password: 'La contraseña es muy débil. Usa al menos 8 caracteres.',
  same_password: 'Esa ya es tu contraseña actual. Elige una distinta.',
  over_request_rate_limit: 'Demasiados intentos. Espera un minuto e inténtalo otra vez.',
  over_email_send_rate_limit: 'Ya te enviamos un código hace poco. Espera un minuto antes de pedir otro.',
  otp_expired: 'El código no es correcto o ya venció. Revisa el último correo o pide otro.',
  email_address_invalid: 'Ese correo no es válido. Revisa que esté bien escrito.',
  email_address_not_authorized: `Todavía no podemos enviar correos. Escríbenos a ${CONTACT_EMAIL}.`,
}
export const MIN_PASSWORD = 8
const CODE = /^\d{6}$/

type Mode = 'login' | 'signup' | 'verify' | 'forgot' | 'reset'

function greeting(now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('es-PE', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Lima' }).format(now))
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

export function Login({ cloud, onDone }: { cloud: CloudClient; onDone: (email: string) => void }) {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [code, setCode] = useState('')
  const [accept, setAccept] = useState(false)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [legal, setLegal] = useState<LegalDoc | null>(null)

  const mail = email.trim().toLowerCase()
  const asksPassword = mode === 'login' || mode === 'signup' || mode === 'reset'
  const repeats = mode === 'signup' || mode === 'reset'
  const asksCode = mode === 'verify' || mode === 'reset'
  const sent = `Te enviamos un código de 6 números a ${mail}. Si no lo ves, revisa Spam.`

  const go = (next: Mode, message = '') => {
    setMode(next)
    setError('')
    setInfo(message)
    setRepeat('')
    setCode('')
    if (next === 'reset') setPassword('')
  }

  async function attempt(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      const reason = err instanceof Error ? err.message : ''
      setError(AUTH_ERRORS[reason] ?? (navigator.onLine ? 'No se pudo completar. Inténtalo otra vez.' : 'Sin conexión. Conéctate a internet para entrar la primera vez.'))
    } finally {
      setBusy(false)
    }
  }

  async function login() {
    try {
      await cloud.signIn(mail, password)
    } catch (err) {
      if (!(err instanceof Error) || err.message !== 'email_not_confirmed') throw err
      go('verify', `Falta confirmar tu correo. ${sent}`)
      return cloud.resendCode(mail)
    }
    onDone(mail)
  }

  const actions: Record<Mode, () => Promise<void>> = {
    login,
    signup: async () => ((await cloud.signUp(mail, password)) === 'confirm' ? go('verify', sent) : onDone(mail)),
    verify: async () => {
      await cloud.verifyEmail(mail, code)
      onDone(mail)
    },
    forgot: async () => {
      await cloud.requestReset(mail)
      go('reset', `Si ${mail} tiene cuenta, le enviamos un código de 6 números. Si no lo ves, revisa Spam.`)
    },
    reset: async () => {
      await cloud.resetPassword(mail, code, password)
      onDone(mail)
    },
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (repeats && password !== repeat) return setError('Las contraseñas no coinciden.')
    void attempt(actions[mode])
  }

  const again = () =>
    void attempt(async () => {
      await (mode === 'reset' ? cloud.requestReset(mail) : cloud.resendCode(mail))
      setInfo('Listo, te enviamos otro código. Usa el más reciente.')
    })

  const valid =
    mail.includes('@') &&
    (!asksPassword || password.length >= MIN_PASSWORD) &&
    (!repeats || repeat.length > 0) &&
    (!asksCode || CODE.test(code)) &&
    (mode !== 'signup' || accept)

  const copy: Record<Mode, { title: string; lead: string; action: string }> = {
    login: { title: greeting(), lead: 'Entra con tu correo y contraseña. Solo se pide la primera vez en cada equipo.', action: 'Entrar' },
    signup: { title: 'Bienvenido', lead: 'Crea tu cuenta una sola vez. Tienes 30 días gratis y tus datos se ven igual en el celular y en la PC.', action: 'Crear cuenta' },
    verify: { title: 'Confirma tu correo', lead: info, action: 'Confirmar' },
    forgot: { title: 'Recupera tu acceso', lead: 'Escribe tu correo y te enviaremos un código para crear una contraseña nueva.', action: 'Enviar código' },
    reset: { title: 'Nueva contraseña', lead: info, action: 'Guardar y entrar' },
  }

  if (legal) return <main className="content"><LegalText doc={legal} onBack={() => setLegal(null)} /></main>

  return (
    <main className="auth">
      <p className="auth__brand"><Mark size={32} /> Finance</p>
      <div className="auth__card">
        <h1 className="auth__hello">{copy[mode].title}</h1>
        <p className="auth__lead" role={asksCode ? 'status' : undefined}>{copy[mode].lead}</p>
        <form onSubmit={submit}>
          {asksCode ? (
            <label className="field">
              <span>Código de 6 números</span>
              <input className="input auth__code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} autoFocus required />
            </label>
          ) : (
            <label className="field"><span>Tu correo</span><input className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          )}
          {asksPassword && (
            <label className="field">
              <span>{mode === 'reset' ? 'Contraseña nueva' : 'Contraseña'}</span>
              <input className="input" type={show ? 'text' : 'password'} autoComplete={repeats ? 'new-password' : 'current-password'} minLength={MIN_PASSWORD} value={password} onChange={e => setPassword(e.target.value)} required />
            </label>
          )}
          {repeats && (
            <label className="field">
              <span>Repite la contraseña</span>
              <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)} required />
            </label>
          )}
          {asksPassword && <label className="check"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Mostrar contraseña</label>}
          {mode === 'signup' && (
            <>
              <label className="check"><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} /> Acepto los términos y la política de privacidad</label>
              <p className="auth__note">
                Léelos: <button type="button" className="link" onClick={() => setLegal('terminos')}>Términos de uso</button> · <button type="button" className="link" onClick={() => setLegal('privacidad')}>Política de privacidad</button>
              </p>
            </>
          )}
          <button type="submit" className="btn btn--primary btn--block" disabled={busy || !valid}>{busy ? 'Un momento…' : copy[mode].action}</button>
          {asksCode && <button type="button" className="btn btn--ghost btn--block auth__alt" disabled={busy} onClick={again}>Enviar otro código</button>}
          <button type="button" className="btn btn--ghost btn--block auth__alt" disabled={busy} onClick={() => go(mode === 'login' ? 'signup' : 'login')}>
            {mode === 'login' ? 'Crear una cuenta nueva' : mode === 'signup' ? 'Ya tengo cuenta' : 'Volver a entrar'}
          </button>
          {mode === 'login' && <p className="auth__forgot"><button type="button" className="link" onClick={() => go('forgot')}>Olvidé mi contraseña</button></p>}
        </form>
        <p className="pin__error" role="alert">{error}</p>
      </div>
    </main>
  )
}
