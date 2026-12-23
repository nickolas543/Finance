import { useEffect, useRef, useState } from 'react'

const MS = 600

/** La cifra sube o baja hasta su valor en poco más de medio segundo. Sin animación si el equipo pide menos movimiento. */
export function useCountUp(value: number): number {
  const animate = typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const [shown, setShown] = useState(animate ? 0 : value)
  const from = useRef(shown)
  useEffect(() => {
    if (!animate) return
    // El tiempo se mide desde el primer cuadro dibujado: así no se salta la animación si el equipo estaba ocupado.
    let start = -1
    const a = from.current
    let frame = requestAnimationFrame(function step(now) {
      if (start < 0) start = now
      const p = Math.min(1, (now - start) / MS)
      const v = p === 1 ? value : Math.round(a + (value - a) * (1 - (1 - p) ** 3))
      from.current = v
      setShown(v)
      if (p < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, animate])
  return animate ? shown : value
}
