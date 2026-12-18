import { Cell, Pie, PieChart as RPieChart } from 'recharts'
import type { CategoryRow } from '../../domain/stats'

export function PieChart({ rows, size = 180, animate = true }: { rows: CategoryRow[]; size?: number; animate?: boolean }) {
  if (rows.length === 0) return null
  return (
    <RPieChart width={size} height={size} aria-hidden="true">
      <Pie data={rows} dataKey="cents" nameKey="name" innerRadius={size * 0.28} outerRadius={size * 0.48} stroke="#fff" strokeWidth={2} isAnimationActive={animate}>
        {rows.map(r => (
          <Cell key={r.categoryId} fill={r.color} />
        ))}
      </Pie>
    </RPieChart>
  )
}
