import { useState, type FormEvent } from 'react'
import type { CloudClient } from '../data/supabase'
import { Mark } from './components/Icon'
import { LangSwitch } from './components/LangPicker'
import { CONTACT_EMAIL, LegalText, type LegalDoc } from './Legal'
import { t, tk } from '../i18n'

export const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: tk('Correo o contraseña incorrectos.'),
  user_already_exists: tk('Ese correo ya tiene cuenta. Entra con tu contraseña.'),
  email_exists: tk('Ese correo ya tiene cuenta. Entra con tu contraseña.'),
  weak_password: tk('La contraseña es muy débil. Usa al menos 8 caracteres.'),
  same_password: tk('Esa ya es tu contraseña actual. Elige una distinta.'),
  over_request_rate_limit: tk('Demasiados intentos. Espera un minuto e inténtalo otra vez.'),
  over_email_send_rate_limit: tk('Ya te enviamos un código hace poco. Espera un minuto antes de pedir otro.'),
  otp_expired: tk('El código no es correcto o ya venció. Revisa el último correo o pide otro.'),
  email_address_invalid: tk('Ese correo no es válido. Revisa que esté bien escrito.'),
  email_address_not_authorized: tk('Todavía no podemos enviar correos. Escríbenos a {email}.'),
}
/** Mensaje de un error de la cuenta, en el idioma elegido. */
export const authError = (code: string): string | undefined => (AUTH_ERRORS[code] ? t(AUTH_ERRORS[code], { email: CONTACT_EMAIL }) : undefined)
export const MIN_PASSWORD = 8
const CODE = /^\d{6}$/

type Mode = 'login' | 'signup' | 'verify' | 'forgot' | 'reset'

function greeting(now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('es-PE', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Lima' }).format(now))
  return h < 12 ? t('Buenos días') : h < 19 ? t('Buenas tardes') : t('Buenas noches')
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
  /** Cada intento vuelve a mover el aviso, aunque diga lo mismo. */
  const [tries, setTries] = useState(0)
  const [legal, setLegal] = useState<LegalDoc | null>(null)

  const mail = email.trim().toLowerCase()
  const asksPassword = mode === 'login' || mode === 'signup' || mode === 'reset'
  const repeats = mode === 'signup' || mode === 'reset'
  const asksCode = mode === 'verify' || mode === 'reset'
  const sent = t('Te enviamos un código de 6 números a {a}. Si no lo ves, revisa Spam.', { a: mail })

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
      setError(authError(reason) ?? (navigator.onLine ? t('No se pudo completar. Inténtalo otra vez.') : t('Sin conexión. Conéctate a internet para entrar la primera vez.')))
    } finally {
      setBusy(false)
    }
  }

  async function login() {
    try {
      await cloud.signIn(mail, password)
    } catch (err) {
      if (!(err instanceof Error) || err.message !== 'email_not_confirmed') throw err
      go('verify', t('Falta confirmar tu correo. {a}', { a: sent }))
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
      go('reset', t('Si {a} tiene cuenta, le enviamos un código de 6 números. Si no lo ves, revisa Spam.', { a: mail }))
    },
    reset: async () => {
      await cloud.resetPassword(mail, code, password)
      onDone(mail)
    },
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setTries(n => n + 1)
    const missing = problem()
    if (missing) return setError(missing)
    if (repeats && password !== repeat) return setError(t('Las contraseñas no coinciden.'))
    void attempt(actions[mode])
  }

  const again = () =>
    void attempt(async () => {
      await (mode === 'reset' ? cloud.requestReset(mail) : cloud.resendCode(mail))
      setInfo(t('Listo, te enviamos otro código. Usa el más reciente.'))
    })

  const short = MIN_PASSWORD - password.length
  /** Lo que falta para poder seguir, dicho con palabras: el botón nunca queda gris sin explicar por qué. */
  const problem = () =>
    asksCode && !CODE.test(code) ? t('El código tiene 6 números. Revisa tu correo.') :
    !asksCode && !mail.includes('@') ? t('Escribe tu correo completo, por ejemplo nombre@gmail.com.') :
    asksPassword && short > 0 ? (repeats ? t('La contraseña debe tener al menos {a} caracteres. Puedes usar letras y números.', { a: MIN_PASSWORD }) : t('La contraseña no es correcta.')) :
    repeats && repeat.length === 0 ? t('Repite la contraseña para confirmarla.') :
    mode === 'signup' && !accept ? t('Marca la casilla para aceptar los términos y la política de privacidad.') : ''

  const copy: Record<Mode, { title: string; lead: string; action: string }> = {
    login: { title: greeting(), lead: t('Entra con tu correo y contraseña. Solo se pide la primera vez en cada equipo.'), action: t('Entrar') },
    signup: { title: t('Bienvenido'), lead: t('Crea tu cuenta una sola vez. Tienes 30 días gratis y tus datos se ven igual en el celular y en la PC.'), action: t('Crear cuenta') },
    verify: { title: t('Confirma tu correo'), lead: info, action: t('Confirmar') },
    forgot: { title: t('Recupera tu acceso'), lead: t('Escribe tu correo y te enviaremos un código para crear una contraseña nueva.'), action: t('Enviar código') },
    reset: { title: t('Nueva contraseña'), lead: info, action: t('Guardar y entrar') },
  }

  if (legal) return <main className="content"><LegalText doc={legal} onBack={() => setLegal(null)} /></main>

  return (
    <main className="auth">
      <LangSwitch />
      <p className="auth__brand"><Mark size={32} />{' '}{t('Finance')}</p>
      <div className="auth__card">
        <h1 className="auth__hello">{copy[mode].title}</h1>
        <p className="auth__lead" role={asksCode ? 'status' : undefined}>{copy[mode].lead}</p>
        <form onSubmit={submit} noValidate>
          {asksCode ? (
            <label className="field">
              <span>{t('Código de 6 números')}</span>
              <input className="input auth__code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} autoFocus required />
            </label>
          ) : (
            <label className="field"><span>{t('Tu correo')}</span><input className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          )}
          {asksPassword && (
            <div className={repeats ? 'field' : undefined}>
              <label className={repeats ? 'field auth__pass' : 'field'}>
                <span>{mode === 'reset' ? t('Contraseña nueva') : t('Contraseña')}</span>
                <input className="input" type={show ? 'text' : 'password'} autoComplete={repeats ? 'new-password' : 'current-password'} minLength={MIN_PASSWORD} value={password} onChange={e => setPassword(e.target.value)} aria-describedby={repeats ? 'pass-hint' : undefined} required />
              </label>
              {repeats && (
                <small id="pass-hint" className={`auth__hint${short <= 0 ? ' auth__hint--ok' : ''}`} aria-live="polite">
                  {short <= 0 ? t('✓ Tiene {a} caracteres o más.', { a: MIN_PASSWORD }) : password ? t('Mínimo {a} caracteres: te faltan {b}.', { a: MIN_PASSWORD, b: short }) : t('Mínimo {a} caracteres, con letras o números.', { a: MIN_PASSWORD })}
                </small>
              )}
            </div>
          )}
          {repeats && (
            <label className="field">
              <span>{t('Repite la contraseña')}</span>
              <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)} required />
            </label>
          )}
          {asksPassword && <label className="check"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />{' '}{t('Mostrar contraseña')}</label>}
          {mode === 'signup' && (
            <>
              <label className="check"><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} />{' '}{t('Acepto los términos y la política de privacidad')}</label>
              <p className="auth__note">
                {t('Léelos:')}{' '}<button type="button" className="link" onClick={() => setLegal('terminos')}>{t('Términos de uso')}</button> · <button type="button" className="link" onClick={() => setLegal('privacidad')}>{t('Política de privacidad')}</button>
              </p>
            </>
          )}
          <p key={tries} className="pin__error auth__error" role="alert">{error}</p>
          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>{busy ? <><span className="spin" aria-hidden="true" />{t('Un momento…')}</> : copy[mode].action}</button>
          {asksCode && <button type="button" className="btn btn--ghost btn--block auth__alt" disabled={busy} onClick={again}>{t('Enviar otro código')}</button>}
          <button type="button" className="btn btn--ghost btn--block auth__alt" disabled={busy} onClick={() => go(mode === 'login' ? 'signup' : 'login')}>
            {mode === 'login' ? t('Crear una cuenta nueva') : mode === 'signup' ? t('Ya tengo cuenta') : t('Volver a entrar')}
          </button>
          {mode === 'login' && <p className="auth__forgot"><button type="button" className="link" onClick={() => go('forgot')}>{t('Olvidé mi contraseña')}</button></p>}
        </form>
      </div>
    </main>
  )
}
