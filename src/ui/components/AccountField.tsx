import { useAccountChoices } from '../hooks/useAccounts'
import { t } from '../../i18n'

/** Lista para elegir la cuenta. No aparece si solo hay una. */
export function AccountField({ label, value, onChange }: { label: string; value: string | undefined; onChange: (id: string) => void }) {
  const accounts = useAccountChoices()
  if (accounts.length === 0) return null
  const known = value === undefined || accounts.some(a => a.id === value)
  return (
    <label className="field">
      <span>{label}</span>
      <select className="input" value={value ?? accounts[0].id} onChange={e => onChange(e.target.value)}>
        {!known && <option value={value}>{t('Cuenta eliminada')}</option>}
        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    </label>
  )
}
