/** Iconos de línea propios, un solo trazo de 1.8 px sobre una retícula de 24. */
const PATHS = {
  home: 'M3.5 10.5 12 4l8.5 6.5M5.5 9v10.5h4.5v-6h4v6h4.5V9',
  list: 'M8.5 6.5h12M8.5 12h12M8.5 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01',
  plus: 'M12 5v14M5 12h14',
  chart: 'M4 20h16M7 16.5V11M12 16.5V6M17 16.5v-8',
  card: 'M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h4',
  calendar: 'M4 6h16v14H4zM4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h2M14 14h2M8 17h2',
  wallet: 'M4 7.5h14.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18zM4 7.5A2 2 0 0 1 6 5.5h11v2M16 13.5h.01',
  swap: 'M4 8.5h15M15.5 5l3.5 3.5-3.5 3.5M20 15.5H5M8.5 12 5 15.5 8.5 19',
  budget: 'M4 17a8 8 0 1 1 16 0M12 17l3.8-5.2M4 20.5h16',
  goal: 'M6 20.5V4M6 5h11.5L15 8.75l2.5 3.75H6',
  print: 'M7 9V4h10v5M7 17H4.5v-8h15v8H17M7 14h10v6H7z',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  more: 'M4 7h16M4 12h16M4 17h10',
  mic: 'M12 4a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 12 4ZM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5',
  cloud: 'M7.5 18.5a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17.5 10a3.75 3.75 0 0 1 0 8.5z',
  sync: 'M19 8.5A7.5 7.5 0 0 0 5.6 7M5 15.5a7.5 7.5 0 0 0 13.4 1.5M19 4v4.5h-4.5M5 20v-4.5h4.5',
  offline: 'M4 4l16 16M9.5 6.3A5.5 5.5 0 0 1 17.5 10a3.75 3.75 0 0 1 2.2 6.8M16 18.5H7.5a4 4 0 0 1-.6-7.95',
  alert: 'M12 4 3 19.5h18zM12 10v4.5M12 17h.01',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  send: 'M5 12h13M13 6l6 6-6 6',
  back: 'M15 5l-7 7 7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chat: 'M12 3.75a8.25 8.25 0 0 0-7.1 12.45L3.75 20.25l4.2-1.1A8.25 8.25 0 1 0 12 3.75ZM9 9.5c.2 1.9 2.6 4.4 5.5 5l1-1.2-1.6-.9-.8.8c-.9-.4-1.9-1.4-2.3-2.3l.8-.8-.9-1.6z',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Marca de Finance: la F del logo sobre un sello azul marino. */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <span className="mark" style={{ width: size, height: size }} aria-hidden="true">
      <img src="/img/logo-f.png" alt="" height={Math.round(size * 0.68)} />
    </span>
  )
}
