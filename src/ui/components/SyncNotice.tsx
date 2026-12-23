import { useState } from 'react'
import { useCloud } from '../CloudGate'
import { t } from '../../i18n'

/** El respaldo es automático y no se muestra; solo avisa, con palabras, cuando falló. */
export function SyncNotice() {
  const cloud = useCloud()
  const state = cloud?.state
  const [failed, setFailed] = useState(false)
  // Mientras reintenta ("syncing") conserva el aviso, para que no parpadee.
  if (state === 'error' && !failed) setFailed(true)
  if ((state === 'ok' || state === 'offline') && failed) setFailed(false)
  if (!cloud || !failed) return null
  return (
    <p className="plan-notice no-print">
      {t('No se pudo guardar la copia en internet. Lo que anotaste sigue en este equipo.')}{' '}
      <button type="button" className="link" disabled={state === 'syncing'} onClick={cloud.syncNow}>{state === 'syncing' ? t('Reintentando…') : t('Reintentar')}</button>
    </p>
  )
}
