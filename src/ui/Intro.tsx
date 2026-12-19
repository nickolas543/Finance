import { useCallback, useEffect, useRef, useState } from 'react'

const SEEN = 'intro'
/** Si el video no arranca en este tiempo, se entra directo a la app. */
const START_LIMIT_MS = 1500
const FADE_MS = 350

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const portrait = () => window.innerHeight >= window.innerWidth

/**
 * Presentación del logo al abrir la app. Va encima mientras la app carga debajo, así casi no agrega espera.
 * Se salta con un toque y nunca impide entrar: si algo falla, desaparece.
 */
export function Intro() {
  const [phase, setPhase] = useState<'on' | 'leaving' | 'off'>(() => (sessionStorage.getItem(SEEN) || calm() ? 'off' : 'on'))
  const video = useRef<HTMLVideoElement>(null)
  const leave = useCallback(() => setPhase(p => (p === 'on' ? 'leaving' : p)), [])

  useEffect(() => {
    const v = video.current
    if (!v) return
    sessionStorage.setItem(SEEN, '1')
    let url = ''
    let stop = false
    const limit = setTimeout(leave, START_LIMIT_MS)
    const started = () => clearTimeout(limit)
    v.addEventListener('playing', started)
    window.addEventListener('keydown', leave)
    // Se carga entero: el protocolo local de la app no siempre entrega video por partes.
    fetch(`/img/intro-${portrait() ? 'celular' : 'pc'}.webm`)
      .then(r => r.blob())
      .then(b => {
        if (stop) return
        url = URL.createObjectURL(b)
        v.src = url
        return v.play()
      })
      .catch(() => {
        if (!stop) leave()
      })
    return () => {
      stop = true
      clearTimeout(limit)
      v.removeEventListener('playing', started)
      window.removeEventListener('keydown', leave)
      if (url) URL.revokeObjectURL(url)
    }
  }, [leave])

  useEffect(() => {
    if (phase !== 'leaving') return
    const t = setTimeout(() => setPhase('off'), FADE_MS)
    return () => clearTimeout(t)
  }, [phase])

  if (phase === 'off') return null
  return (
    <button type="button" className={`intro${phase === 'leaving' ? ' intro--leaving' : ''}`} aria-label="Saltar presentación" onClick={leave}>
      <video ref={video} muted playsInline disablePictureInPicture onEnded={leave} onError={leave} />
    </button>
  )
}
