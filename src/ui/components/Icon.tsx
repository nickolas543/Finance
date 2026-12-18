/** Iconos de línea propios, un solo trazo de 1.8 px sobre una retícula de 24. */
const PATHS = {
  home: 'M3.5 10.5 12 4l8.5 6.5M5.5 9v10.5h4.5v-6h4v6h4.5V9',
  list: 'M8.5 6.5h12M8.5 12h12M8.5 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01',
  plus: 'M12 5v14M5 12h14',
  chart: 'M4 20h16M7 16.5V11M12 16.5V6M17 16.5v-8',
  card: 'M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h4',
  calendar: 'M4 6h16v14H4zM4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h2M14 14h2M8 17h2',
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
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Marca de Finance: una F de dos trazos dentro de un sello redondeado. */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill="#2D6CDF" />
      <path d="M11 23V9h11M11 16h8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
