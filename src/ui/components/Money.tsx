import { formatPEN } from '../../domain/money'

export function Money({ cents, className = '', signed = false }: { cents: number; className?: string; signed?: boolean }) {
  const cls = signed ? (cents < 0 ? 'neg' : 'pos') : ''
  return <span className={`num ${cls} ${className}`.trim()}>{formatPEN(cents)}</span>
}
