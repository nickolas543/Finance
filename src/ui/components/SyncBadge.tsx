import { useCloud } from '../CloudGate'
import { Icon, type IconName } from './Icon'

const STATE: Record<string, { icon: IconName; text: string }> = {
  ok: { icon: 'cloud', text: 'Respaldado' },
  syncing: { icon: 'sync', text: 'Sincronizando…' },
  offline: { icon: 'offline', text: 'Sin conexión — se guardará luego' },
  error: { icon: 'alert', text: 'No se pudo sincronizar' },
}

export function SyncBadge() {
  const cloud = useCloud()
  if (!cloud) return null
  const s = STATE[cloud.state]
  return (
    <button type="button" className={`sync sync--${cloud.state}`} onClick={cloud.syncNow} title={`${s.text}. Toca para sincronizar ahora.`} aria-label={s.text}>
      <Icon name={s.icon} size={16} />
      <span className="sync__text">{s.text}</span>
    </button>
  )
}
