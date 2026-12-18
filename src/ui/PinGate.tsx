import { useState, type ReactNode } from 'react'
import { hashPin, verifyPin, type StoredPin } from '../security/pin'
import { Mark } from './components/Icon'

const LEN = 4
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']

type Props = { stored: StoredPin | null; onCreate: (s: StoredPin) => void; children: ReactNode }

export function PinGate({ stored, onCreate, children }: Props) {
  const [unlocked, setUnlocked] = useState(false)
  const [digits, setDigits] = useState('')
  const [first, setFirst] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (unlocked) return <>{children}</>

  const creating = stored === null
  const title = creating ? (first === null ? 'Crea tu PIN de 4 dígitos' : 'Repite tu PIN') : 'Ingresa tu PIN'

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
        setError('Los PIN no coinciden. Empieza de nuevo.')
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
      <p className="pin__brand"><Mark size={30} /> Finance</p>
      <h1 className="pin__title">{title}</h1>
      <div className="pin__dots" aria-label={`${digits.length} de ${LEN} dígitos`}>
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
            <button key={i} type="button" className={k === '⌫' ? 'pin__key--erase' : undefined} onClick={() => press(k)} aria-label={k === '⌫' ? 'Borrar' : k}>
              {k === '⌫' ? 'Borrar' : k}
            </button>
          ),
        )}
      </div>
    </main>
  )
}
