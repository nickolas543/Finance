import { monthName, type Period } from '../../domain/dates'
import { formatPEN } from '../../domain/money'
import { t } from '../../i18n'

/** Gráficas del reporte A4, en SVG puro para que impriman nítidas. */
const NAVY = '#0b2552'
const BLUE = '#2d6cdf'
const GREY = '#c5cedc'
const INK = '#0e1a2e'
const MUTED = '#56627a'
export const SERIES = [NAVY, BLUE, '#0f7f74', '#86a8e0', '#7b879b', '#c5cedc']
const DARK_TEXT = new Set(['#86a8e0', '#c5cedc'])

const plain = (cents: number) => Math.round(cents / 100).toLocaleString('en-US')

/** Tope "redondo" del eje y sus 4 divisiones. */
export function axis(maxCents: number): number[] {
  const step = Math.max(maxCents, 10_000) / 4
  const pow = 10 ** Math.floor(Math.log10(step))
  const nice = [1, 2, 2.5, 5, 10].find(n => n * pow >= step)! * pow
  return [0, 1, 2, 3, 4].map(i => i * nice)
}

/** Ingresos frente a gastos y lo que quedó. Ambas gráficas comparten `maxCents` para poder compararlas. */
export function BalanceChart({ incomeCents, expenseCents, maxCents }: { incomeCents: number; expenseCents: number; maxCents: number }) {
  const W = 224, H = 100, left = 38, top = 8, bottom = 18
  const ticks = axis(maxCents)
  const plot = H - top - bottom
  const y = (c: number) => top + plot - (c / ticks[4]) * plot
  const barW = (W - left - 24) / 2
  const saved = Math.max(0, incomeCents - expenseCents)
  const bar = (x: number, from: number, to: number, fill: string, color: string, name: string) =>
    to > from && (
      <g key={name}>
        <rect x={x} y={y(to)} width={barW} height={y(from) - y(to)} fill={fill} />
        {y(from) - y(to) >= 13 && <text x={x + barW / 2} y={(y(from) + y(to)) / 2 + 3.5} textAnchor="middle" fontSize="10" fontWeight="600" fill={color}>{plain(to - from)}</text>}
      </g>
    )
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Ingresos {a}, gastos {b}', { a: formatPEN(incomeCents), b: formatPEN(expenseCents) })}>
      {ticks.map(t => (
        <g key={t}>
          <line x1={left} x2={W} y1={y(t)} y2={y(t)} stroke={t === 0 ? MUTED : '#e3e8f1'} strokeWidth={t === 0 ? 0.8 : 0.6} />
          <text x={left - 5} y={y(t) + 3} textAnchor="end" fontSize="8.5" fill={MUTED}>{plain(t)}</text>
        </g>
      ))}
      {bar(left + 12, 0, incomeCents, NAVY, '#fff', 'ingresos')}
      {bar(left + 12 + barW, 0, expenseCents, BLUE, '#fff', 'gastos')}
      {bar(left + 12 + barW, expenseCents, expenseCents + saved, GREY, INK, 'queda')}
      <text x={left + 12 + barW / 2} y={H - 5} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={INK}>{t('Ingresos')}</text>
      <text x={left + 12 + barW * 1.5} y={H - 5} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={INK}>{saved > 0 ? t('Gastos y saldo') : t('Gastos')}</text>
    </svg>
  )
}

export type Slice = { name: string; cents: number }

/** Dona con el porcentaje dentro de cada tramo y la leyenda con montos al lado. */
export function Donut({ slices, empty }: { slices: Slice[]; empty: string }) {
  const total = slices.reduce((a, s) => a + s.cents, 0)
  if (total <= 0) return <p className="rp-empty">{empty}</p>
  const S = 100, w = 27, r = (S - w) / 2, c = 2 * Math.PI * r
  let acc = 0
  return (
    <div className="rp-donut">
      <svg width={86} height={86} viewBox={`0 0 ${S} ${S}`} aria-hidden="true">
        {slices.map((s, i) => {
          const share = s.cents / total
          const start = acc
          acc += share
          const mid = (start + share / 2) * 2 * Math.PI - Math.PI / 2
          const fill = SERIES[i % SERIES.length]
          return (
            <g key={i}>
              <circle cx={S / 2} cy={S / 2} r={r} fill="none" stroke={fill} strokeWidth={w} strokeDasharray={`${Math.max(share * c - (slices.length > 1 ? 1 : 0), 0.4)} ${c}`} strokeDashoffset={-start * c} transform={`rotate(-90 ${S / 2} ${S / 2})`} />
              {share >= 0.09 && <text x={S / 2 + r * Math.cos(mid)} y={S / 2 + r * Math.sin(mid) + 3} textAnchor="middle" fontSize="10" fontWeight="600" fill={DARK_TEXT.has(fill) ? INK : '#fff'}>{Math.round(share * 100)}%</text>}
            </g>
          )
        })}
      </svg>
      <ul>
        {slices.map((s, i) => (
          <li key={i}><i style={{ background: SERIES[i % SERIES.length] }} /><span>{s.name}</span><b>{plain(s.cents)}</b></li>
        ))}
      </ul>
    </div>
  )
}

export type TrendPoint = { period: Period; incomeCents: number; expenseCents: number }

/** Gastos como área y ingresos como línea, últimos 6 meses. */
export function TrendChart({ data }: { data: TrendPoint[] }) {
  const W = 340, H = 100, left = 38, right = 12, top = 8, bottom = 18
  const ticks = axis(Math.max(...data.flatMap(d => [d.incomeCents, d.expenseCents])))
  const plot = H - top - bottom
  const x = (i: number) => left + 12 + (i * (W - left - right - 24)) / Math.max(1, data.length - 1)
  const y = (c: number) => top + plot - (c / ticks[4]) * plot
  const line = (k: 'incomeCents' | 'expenseCents') => data.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d[k])}`).join('')
  return (
    <>
      <p className="rp-legend"><span><i style={{ background: NAVY }} />{t('Ingresos')}</span><span><i style={{ background: '#86a8e0' }} />{t('Gastos')}</span></p>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {ticks.map(t => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke={t === 0 ? MUTED : '#e3e8f1'} strokeWidth={t === 0 ? 0.8 : 0.6} />
            <text x={left - 5} y={y(t) + 3} textAnchor="end" fontSize="8.5" fill={MUTED}>{plain(t)}</text>
          </g>
        ))}
        <path d={`${line('expenseCents')}L${x(data.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="#d9e4f8" />
        <path d={line('expenseCents')} fill="none" stroke="#86a8e0" strokeWidth="1.6" strokeLinejoin="round" />
        <path d={line('incomeCents')} fill="none" stroke={NAVY} strokeWidth="1.8" strokeLinejoin="round" />
        {data.map((d, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(d.expenseCents)} r="2.4" fill="#fff" stroke="#86a8e0" strokeWidth="1.5" />
            <circle cx={x(i)} cy={y(d.incomeCents)} r="2.6" fill={NAVY} />
            <text x={x(i)} y={H - 5} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={INK}>{monthName(d.period.index).slice(0, 3)}</text>
          </g>
        ))}
      </svg>
      <ul className="sr-only" aria-label={t('Ingresos y gastos de los últimos 6 meses')}>
        {data.map(d => <li key={`${d.period.year}-${d.period.index}`}>{t('{mes}: ingresos {a}, gastos {b}', { mes: monthName(d.period.index), a: formatPEN(d.incomeCents), b: formatPEN(d.expenseCents) })}</li>)}
      </ul>
    </>
  )
}
