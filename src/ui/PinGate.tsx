import { useState, type FormEvent, type ReactNode } from 'react'
import { hashPin, verifyPin, type StoredPin } from '../security/pin'
import { Mark } from './components/Icon'
import { authError } from './Login'
import { t } from '../i18n'

const LEN = 4
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']

/** Salida para quien olvidó el PIN; solo existe si hay una cuenta que lo respalde. */
type Recovery = { check: (password: string) => Promise<void>; signOut: () => Promise<'ok' | 'pending'> }
type Props = { stored: StoredPin | null; onCreate: (s: StoredPin) => void; recovery?: Recovery; children: ReactNode }

export function PinGate({ stored, onCreate, recovery, children }: Props) {
  const [unlocked, setUnlocked] = useState(false)
  const [digits, setDigits] = useState('')
  const [first, setFirst] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [renewing, setRenewing] = useState(false)

  if (unlocked) return <>{children}</>
  if (forgot && recovery)
    return (
      <ForgotPin
        recovery={recovery}
        onOk={() => { setForgot(false); setRenewing(true); setError('') }}
        onBack={() => setForgot(false)}
      />
    )

  const creating = stored === null || renewing
  const title = creating ? (first === null ? t('Crea tu PIN de 4 dígitos') : t('Repite tu PIN')) : t('Ingresa tu PIN')

  async function complete(pin: string) {
    setBusy(true)
    if (creating && first === null) {
      setFirst(pin)
      setError('')
    } else if (creating) {
      if (pin === first) {
        onCreate(await hashPin(pin))
        setUnlocked(true)
      } else {
        setFirst(null)
        setError(t('Los PIN no coinciden. Empieza de nuevo.'))
      }
    } else if (await verifyPin(pin, stored)) {
      setUnlocked(true)
    } else {
      setError('PIN incorrecto. Intenta otra vez.')
    }
    setDigits('')
    setBusy(false)
  }

  function press(k: string) {
    if (busy) return
    if (k === '⌫') return setDigits(d => d.slice(0, -1))
    const next = digits + k
    setDigits(next)
    if (next.length === LEN) void complete(next)
  }

  return (
    <main className="pin">
      <p className="pin__brand"><Mark size={30} />{' '}{t('Finance')}</p>
      <h1 className="pin__title">{title}</h1>
      <div className="pin__dots" aria-label={t('{a} de {b} dígitos', { a: digits.length, b: LEN })}>
        {Array.from({ length: LEN }, (_, i) => (
          <span key={i} className={i < digits.length ? 'on' : ''} />
        ))}
      </div>
      <p className="pin__error" role="alert">{error}</p>
      <div className="pin__pad">
        {KEYS.map((k, i) =>
          k === '' ? (
            <span key={i} />
          ) : (
            <button key={i} type="button" className={k === '⌫' ? 'pin__key--erase' : undefined} onClick={() => press(k)} aria-label={k === '⌫' ? t('Borrar') : k}>
              {k === '⌫' ? t('Borrar') : k}
            </button>
          ),
        )}
      </div>
      {!creating && recovery && <button type="button" className="link" disabled={busy} onClick={() => { setDigits(''); setForgot(true) }}>{t('Olvidé mi PIN')}</button>}
    </main>
  )
}

function ForgotPin({ recovery, onOk, onBack }: { recovery: Recovery; onOk: () => void; onBack: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await recovery.check(password)
      onOk()
    } catch (err) {
      const code = err instanceof Error ? err.message : ''
      setError(code === 'invalid_credentials' ? t('La contraseña no es correcta.') : (authError(code) ?? t('No se pudo comprobar. Revisa tu conexión e inténtalo otra vez.')))
      setBusy(false)
    }
  }

  async function leave() {
    setBusy(true)
    setError('')
    const result = await recovery.signOut().catch(() => 'pending' as const)
    if (result === 'ok') return
    setError(t('Hay datos que aún no se respaldan. Conéctate a internet e inténtalo otra vez para no perderlos.'))
    setBusy(false)
  }

  return (
    <main className="pin">
      <p className="pin__brand"><Mark size={30} />{' '}{t('Finance')}</p>
      <h1 className="pin__title">{t('Olvidé mi PIN')}</h1>
      <form className="pin__forgot" onSubmit={submit}>
        <p>{t('Escribe la contraseña de tu cuenta y podrás crear un PIN nuevo.')}</p>
        <label className="field"><span>{t('Contraseña')}</span><input className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} autoFocus required /></label>
        <p className="pin__error" role="alert">{error}</p>
        <button type="submit" className="btn btn--primary btn--block" disabled={busy || !password}>{busy ? t('Un momento…') : t('Continuar')}</button>
        <button type="button" className="btn btn--ghost btn--block auth__alt" disabled={busy} onClick={onBack}>{t('Volver')}</button>
        <p className="auth__forgot"><button type="button" className="link" disabled={busy} onClick={() => void leave()}>{t('Tampoco recuerdo mi contraseña')}</button></p>
      </form>
    </main>
  )
}
