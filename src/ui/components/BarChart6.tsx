import { monthName, type Period } from '../../domain/dates'
import { formatPEN } from '../../domain/money'
import { t } from '../../i18n'

type Item = { period: Period; cents: number }
type Props = { data: Item[]; width?: number; height?: number; animate?: boolean; responsive?: boolean }

const label = (cents: number) => (cents > 0 ? Math.round(cents / 100).toLocaleString('en-US') : '')

/** Barras de los últimos meses en SVG puro; la última (el periodo actual) en azul marino. */
export function BarChart6({ data, width = 340, height = 170, responsive = false }: Props) {
  const max = Math.max(...data.map(d => d.cents), 1)
  const top = 18
  const bottom = 22
  const slot = width / Math.max(data.length, 1)
  const barW = Math.min(slot * 0.62, 56)
  const plot = height - top - bottom
  return (
    <>
      <svg
        className="bars"
        width={responsive ? '100%' : width}
        height={responsive ? undefined : height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        focusable="false"
      >
        {data.map((d, i) => {
          const h = d.cents > 0 ? Math.max((d.cents / max) * plot, 3) : 0
          const x = i * slot + (slot - barW) / 2
          const y = top + plot - h
          const rad = Math.min(6, h / 2, barW / 2)
          const last = i === data.length - 1
          return (
            <g key={`${d.period.year}-${d.period.index}`}>
              {h > 0 && (
                <path
                  d={`M${x} ${y + h}V${y + rad}Q${x} ${y} ${x + rad} ${y}H${x + barW - rad}Q${x + barW} ${y} ${x + barW} ${y + rad}V${y + h}Z`}
                  fill={last ? '#0b2552' : '#b9c9e6'}
                />
              )}
              <text x={x + barW / 2} y={y - 5} textAnchor="middle" fontSize="10" fill="#3d4a63">{label(d.cents)}</text>
              <text x={x + barW / 2} y={height - 5} textAnchor="middle" fontSize="12" fill="#56627a">{monthName(d.period.index).slice(0, 3)}</text>
            </g>
          )
        })}
      </svg>
      <ul className="sr-only" aria-label={t('Gastos de los últimos 6 meses')}>
        {data.map(d => (
          <li key={`${d.period.year}-${d.period.index}`}>{monthName(d.period.index)}: {formatPEN(d.cents)}</li>
        ))}
      </ul>
    </>
  )
}
