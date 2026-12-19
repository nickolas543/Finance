import { leftText, type Usage } from '../../domain/budget'

/** Barra de avance de un presupuesto. El color acompaña; el texto de al lado dice lo mismo. */
export function BudgetBar({ usage, label }: { usage: Usage; label: string }) {
  return (
    <div
      className={`bar bar--${usage.level}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.min(usage.pct, 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${usage.pct} %. ${leftText(usage)}`}
    >
      <span style={{ width: `${Math.min(usage.pct, 100)}%` }} />
    </div>
  )
}
