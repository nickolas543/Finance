import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { useCloud } from '../CloudGate'
import { CONTACT_EMAIL, ExternalLink, whatsappNumber, whatsappShown, whatsappUrl } from '../contact'
import { Icon } from './Icon'
import { t } from '../../i18n'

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
      setMsg(t('¡Listo! Finance quedó activado.'))
    } catch (err) {
      setMsg(err instanceof Error && err.message.includes('invalid_code') ? t('Ese código no existe o ya se usó. Revísalo.') : t('No se pudo activar. Revisa tu conexión e inténtalo otra vez.'))
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit}>
      <label className="field"><span>{t('Código de activación')}</span><input className="input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ABCD-EFGH-JKLM" autoComplete="off" /></label>
      <p role="status" className="muted">{msg}</p>
      <button type="submit" className="btn btn--primary" disabled={busy || code.trim().length < 8}>{busy ? t('Activando…') : t('Activar')}</button>
      <p className="muted">{t('Es un solo pago, sin mensualidades. Pide tu código:')}</p>
      <div className="contact">
        {whatsappNumber() && <ExternalLink className="btn btn--whatsapp" href={whatsappUrl()}><Icon name="chat" size={20} /> {t('Por WhatsApp')}</ExternalLink>}
        <ExternalLink className="btn" href={`mailto:${CONTACT_EMAIL}`}>{t('Por correo')}</ExternalLink>
      </div>
      <p className="muted contact__info">{whatsappNumber() && `WhatsApp ${whatsappShown()} · `}{CONTACT_EMAIL}</p>
    </form>
  )
}

/** Aparece al intentar guardar con el plan vencido. Se cierra solo cuando el código funciona. */
export function Activation({ onClose }: { onClose: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={t('Activa tu plan')}>
      <div className="card">
        <h2>{t('Activa Finance para seguir registrando')}</h2>
        <p>{t('Este cambio no se guardó porque tu prueba terminó. Tus datos están a salvo: puedes verlos, imprimirlos y descargarlos cuando quieras.')}</p>
        <ActivationForm />
        <button type="button" className="btn btn--block" style={{ marginTop: '1rem' }} onClick={onClose}>{t('Ahora no')}</button>
      </div>
    </div>
  )
}

/** Aviso corto en Inicio cuando faltan 7 días o menos, o cuando ya venció. */
export function PlanNotice() {
  const plan = useCloud()?.plan
  const { pathname } = useLocation()
  if (!plan || plan.kind === 'free' || (plan.kind !== 'expired' && plan.daysLeft > 7) || pathname !== '/') return null
  const what = plan.kind === 'trial' ? t('Tu prueba gratis') : t('Tu plan')
  const when = plan.kind === 'expired' ? t('terminó') : plan.daysLeft === 0 ? t('termina hoy') : plan.daysLeft === 1 ? t('termina en 1 día') : t('termina en {a} días', { a: plan.daysLeft })
  return <p className="plan-notice no-print">{what} {when}. <Link to="/ajustes">{t('Activar')}</Link></p>
}
