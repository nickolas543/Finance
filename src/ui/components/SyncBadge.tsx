import { useCloud } from '../CloudGate'
import { Icon, type IconName } from './Icon'
import { t, tk } from '../../i18n'

const STATE: Record<string, { icon: IconName; text: string }> = {
  ok: { icon: 'cloud', text: tk('Respaldado') },
  syncing: { icon: 'sync', text: tk('Sincronizando…') },
  offline: { icon: 'offline', text: tk('Sin conexión — se guardará luego') },
  error: { icon: 'alert', text: tk('No se pudo sincronizar') },
}

export function SyncBadge() {
  const cloud = useCloud()
  if (!cloud) return null
  const s = STATE[cloud.state]
  return (
    <button type="button" className={`sync sync--${cloud.state}`} onClick={cloud.syncNow} title={t('{estado}. Toca para sincronizar ahora.', { estado: t(s.text) })} aria-label={t(s.text)}>
      <Icon name={s.icon} size={16} />
      <span className="sync__text">{t(s.text)}</span>
    </button>
  )
}
