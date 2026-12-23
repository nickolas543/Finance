import { useEffect, useRef, useState, type ReactNode } from 'react'
import { t } from '../../i18n'

type Props = {
  /** Lo que falta para poder guardar, dicho con palabras; vacío si está todo. */
  missing: string
  /** Sin esto, envía el formulario donde está. */
  onSave?: () => Promise<void> | void
  className?: string
  children: ReactNode
}

/** Botón de guardar que siempre responde: si falta algo, lo dice en lugar de quedarse gris. */
export function SaveButton({ missing, onSave, className = '', children }: Props) {
  const [asked, setAsked] = useState(0)
  const [busy, setBusy] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  // El aviso empuja el botón hacia abajo: que no quede tapado por el menú del celular.
  useEffect(() => {
    if (asked > 0) button.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [asked])

  async function run() {
    setBusy(true)
    try {
      // Con el plan vencido el guardado nunca termina (ver readOnly.ts): el botón igual debe quedar libre.
      await Promise.race([onSave!(), new Promise(done => setTimeout(done, 1500))])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {asked > 0 && missing && <p key={asked} className="missing" role="alert">{missing}</p>}
      <button
        ref={button}
        type={onSave ? 'button' : 'submit'}
        className={`btn btn--primary save ${className}`.trim()}
        disabled={busy}
        onClick={e => {
          if (missing) {
            e.preventDefault()
            setAsked(n => n + 1)
          } else if (onSave) void run()
        }}
      >
        {busy ? <><span className="spin" aria-hidden="true" />{t('Guardando…')}</> : children}
      </button>
    </>
  )
}
