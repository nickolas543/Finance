import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { useCloud } from '../CloudGate'
import { CONTACT_EMAIL } from '../Legal'

/** Canjea un código de activación. */
export function ActivationForm() {
  const cloud = useCloud()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    try {
      await cloud!.redeem(code)
      setCode('')
      setMsg('¡Listo! Finance quedó activado.')
    } catch (err) {
      setMsg(err instanceof Error && err.message.includes('invalid_code') ? 'Ese código no existe o ya se usó. Revísalo.' : 'No se pudo activar. Revisa tu conexión e inténtalo otra vez.')
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit}>
      <label className="field"><span>Código de activación</span><input className="input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ABCD-EFGH-JKLM" autoComplete="off" /></label>
      <p role="status" className="muted">{msg}</p>
      <button type="submit" className="btn btn--primary" disabled={busy || code.trim().length < 8}>{busy ? 'Activando…' : 'Activar'}</button>
      <p className="muted" style={{ marginBottom: 0 }}>Es un solo pago, sin mensualidades. Pide tu código a <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </form>
  )
}

/** Aparece al intentar guardar con el plan vencido. Se cierra solo cuando el código funciona. */
export function Activation({ onClose }: { onClose: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Activa tu plan">
      <div className="card">
        <h2>Activa Finance para seguir registrando</h2>
        <p>Este cambio no se guardó porque tu prueba terminó. Tus datos están a salvo: puedes verlos, imprimirlos y descargarlos cuando quieras.</p>
        <ActivationForm />
        <button type="button" className="btn btn--block" style={{ marginTop: '1rem' }} onClick={onClose}>Ahora no</button>
      </div>
    </div>
  )
}

/** Aviso corto en Inicio cuando faltan 7 días o menos, o cuando ya venció. */
export function PlanNotice() {
  const plan = useCloud()?.plan
  const { pathname } = useLocation()
  if (!plan || plan.kind === 'free' || (plan.kind !== 'expired' && plan.daysLeft > 7) || pathname !== '/') return null
  const what = plan.kind === 'trial' ? 'Tu prueba gratis' : 'Tu plan'
  const when = plan.kind === 'expired' ? 'terminó' : plan.daysLeft === 0 ? 'termina hoy' : `termina en ${plan.daysLeft} ${plan.daysLeft === 1 ? 'día' : 'días'}`
  return <p className="plan-notice no-print">{what} {when}. <Link to="/ajustes">Activar</Link></p>
}
