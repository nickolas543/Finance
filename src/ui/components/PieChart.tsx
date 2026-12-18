import type { CategoryRow } from '../../domain/stats'

/** Dona en SVG puro: un círculo por categoría con su tramo de trazo. */
export function PieChart({ rows, size = 180 }: { rows: CategoryRow[]; size?: number; animate?: boolean }) {
  const total = rows.reduce((s, r) => s + r.cents, 0)
  if (rows.length === 0 || total <= 0) return null
  const stroke = size * 0.2
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const gap = rows.length > 1 ? Math.min(2, c / 200) : 0
  let offset = 0
  return (
    <svg className="donut" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {rows.map(row => {
          const len = (row.cents / total) * c
          const seg = (
            <circle
              key={row.categoryId}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={row.color}
              strokeWidth={stroke}
              strokeDasharray={`${Math.max(len - gap, 0.5)} ${c}`}
              strokeDashoffset={-offset}
            />
          )
          offset += len
          return seg
        })}
      </g>
    </svg>
  )
}
