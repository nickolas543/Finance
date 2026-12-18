import { Bar, BarChart, Cell, LabelList, XAxis } from 'recharts'
import { monthName, type Period } from '../../domain/dates'
import { formatPEN } from '../../domain/money'

type Item = { period: Period; cents: number }

export function BarChart6({ data, width = 340, height = 170, animate = true }: { data: Item[]; width?: number; height?: number; animate?: boolean }) {
  const chart = data.map(d => ({ label: monthName(d.period.index).slice(0, 3), soles: d.cents / 100 }))
  return (
    <>
      <BarChart width={width} height={height} data={chart} margin={{ top: 18, right: 4, left: 4, bottom: 0 }} aria-hidden="true">
        <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
        <Bar dataKey="soles" radius={[6, 6, 0, 0]} isAnimationActive={animate}>
          {chart.map((_, i) => (
            <Cell key={i} fill={i === chart.length - 1 ? '#0f5e4f' : '#9cc8bd'} />
          ))}
          <LabelList dataKey="soles" position="top" fontSize={10} formatter={(v: unknown) => (Number(v) > 0 ? `S/ ${Math.round(Number(v)).toLocaleString('en-US')}` : '')} />
        </Bar>
      </BarChart>
      <ul className="sr-only" aria-label="Gastos de los últimos 6 meses">
        {data.map(d => (
          <li key={`${d.period.year}-${d.period.index}`}>{monthName(d.period.index)}: {formatPEN(d.cents)}</li>
        ))}
      </ul>
    </>
  )
}
