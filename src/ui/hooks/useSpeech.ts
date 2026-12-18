import { useCallback, useRef, useState } from 'react'

type Recognition = {
  lang: string
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  stop(): void
}

function getCtor(): (new () => Recognition) | null {
  // En la versión de escritorio (Tauri / WebView2) el dictado del navegador no funciona; en Windows se usa Win + H.
  if ('__TAURI_INTERNALS__' in window) return null
  const w = window as unknown as Record<string, unknown>
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recognition) | null
}

/** Dictado por voz del navegador. onText recibe la frase reconocida. */
export function useSpeech(onText: (text: string) => void, lang = 'es-PE') {
  const [listening, setListening] = useState(false)
  const rec = useRef<Recognition | null>(null)
  const supported = getCtor() !== null

  const start = useCallback(() => {
    const Ctor = getCtor()
    if (!Ctor) return
    if (rec.current) {
      rec.current.stop()
      return
    }
    const r = new Ctor()
    r.lang = lang
    r.interimResults = false
    r.onresult = e => onText(e.results[0][0].transcript)
    r.onend = r.onerror = () => {
      rec.current = null
      setListening(false)
    }
    rec.current = r
    setListening(true)
    r.start()
  }, [lang, onText])

  return { supported, listening, start }
}
