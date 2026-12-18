import { useCloud } from '../CloudGate'

const TEXT = { ok: '☁️ Respaldado', syncing: '🔄 Sincronizando…', offline: '📴 Sin conexión — se guardará luego', error: '⚠️ No se pudo sincronizar' }

export function SyncBadge() {
  const cloud = useCloud()
  if (!cloud) return null
  return (
    <button type="button" className={`sync sync--${cloud.state}`} onClick={cloud.syncNow} title="Sincronizar ahora">
      {TEXT[cloud.state]}
    </button>
  )
}
