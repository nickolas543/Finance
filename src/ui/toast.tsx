import { useEffect, useSyncExternalStore } from 'react'
import { Icon } from './components/Icon'
import { t } from '../i18n'

type Toast = { id: number; text: string; undo?: () => void }

const SHOW_MS = 3200
/** Con "Deshacer" hay que dar tiempo de leer y tocar. */
const UNDO_MS = 7000

let current: Toast | null = null
let n = 0
const listeners = new Set<() => void>()
const set = (next: Toast | null) => {
  current = next
  for (const f of listeners) f()
}

/** Confirma abajo de la pantalla que algo se hizo; con `undo`, permite deshacerlo. */
export const toast = (text: string, undo?: () => void) => set({ id: ++n, text, undo })

export function Toasts() {
  const now = useSyncExternalStore(f => (listeners.add(f), () => void listeners.delete(f)), () => current)
  useEffect(() => {
    if (!now) return
    const timer = setTimeout(() => set(null), now.undo ? UNDO_MS : SHOW_MS)
    return () => clearTimeout(timer)
  }, [now])
  return (
    <div className="toasts no-print" role="status">
      {now && (
        <p key={now.id} className="toast">
          <Icon name="check" size={20} />
          <span>{now.text}</span>
          {now.undo && <button type="button" onClick={() => { now.undo!(); set(null) }}>{t('Deshacer')}</button>}
        </p>
      )}
    </div>
  )
}
