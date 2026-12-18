import type { CategoryRow } from '../../domain/stats'
import { Money } from './Money'

const pct = (n: number) => `${String(n).replace('.', ',')} %`

export function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">nuevo</span>
  if (value === 0) return <span className="muted">= 0 %</span>
  return <span className={value > 0 ? 'up' : 'down'}>{value > 0 ? '▲' : '▼'} {Math.abs(value)} %</span>
}

export function CategoryTable({ rows, totalCents }: { rows: CategoryRow[]; totalCents: number }) {
  return (
    <table className="cat-table" aria-label="Gastos por categoría">
      <thead>
        <tr>
          <th>Categoría</th>
          <th className="r">Monto</th>
          <th className="r">%</th>
          <th className="r">vs. anterior</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.categoryId}>
            <td><span className="dot" style={{ background: r.color }} />{r.name}</td>
            <td className="r"><Money cents={r.cents} /></td>
            <td className="r">{pct(r.pct)}</td>
            <td className="r"><Change value={r.changePct} /></td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th>Total</th>
          <th className="r"><Money cents={totalCents} /></th>
          <th className="r">{rows.length ? '100 %' : '—'}</th>
          <th />
        </tr>
      </tfoot>
    </table>
  )
}
