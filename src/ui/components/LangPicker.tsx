import { useState, useSyncExternalStore } from 'react'
import { getLang, onLangChange, setLang, type Lang } from '../../i18n'

/** Idioma actual; al cambiarlo, quien lo use se vuelve a dibujar. */
export const useLang = () => useSyncExternalStore(onLangChange, getLang)

const NAMES: [Lang, string][] = [['es', 'Español'], ['en', 'English']]

/** Español / English. Cada nombre va en su propio idioma para que cualquiera lo encuentre. */
export function LangPicker() {
  const lang = useLang()
  const [busy, setBusy] = useState(false)
  const pick = async (l: Lang) => {
    if (l === lang) return
    setBusy(true)
    await setLang(l)
    setBusy(false)
  }
  return (
    <div className="tabs" role="tablist" aria-label="Idioma · Language">
      {NAMES.map(([l, name]) => (
        <button key={l} type="button" role="tab" lang={l} aria-selected={lang === l} disabled={busy} onClick={() => void pick(l)}>{name}</button>
      ))}
    </div>
  )
}

/** En la pantalla de entrada: un solo botón con el otro idioma. */
export function LangSwitch() {
  const lang = useLang()
  const other: Lang = lang === 'es' ? 'en' : 'es'
  return (
    <button type="button" className="auth__lang" lang={other} onClick={() => void setLang(other)}>
      {other === 'en' ? 'English' : 'Español'}
    </button>
  )
}
