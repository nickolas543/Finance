import type { ReactNode } from 'react'
import { formatUSD, parseRate, toSoles } from '../../domain/dollars'
import { formatPEN, parseAmountToCents } from '../../domain/money'
import { useApp } from '../AppContext'
import type { DollarRate, SavedRate } from '../hooks/useDollarRate'
import { t } from '../../i18n'

/** `rate` null = usar el cambio del día. */
export type MoneyDraft = { amount: string; usd: boolean; rate: string | null }

const rateText = (d: MoneyDraft, saved: SavedRate | null) => d.rate ?? (saved ? String(saved.rate) : '')

/** Lo escrito, en céntimos de sol (ya convertido) y, si fue en dólares, también en centavos de dólar. */
export function readMoney(d: MoneyDraft, { saved, searching }: DollarRate) {
  const typed = parseAmountToCents(d.amount)
  const rate = d.usd ? parseRate(rateText(d, saved)) : null
  const soles = !typed ? null : !d.usd ? typed : rate ? toSoles(typed, rate) || null : null
  const missing = !typed ? t('Falta el monto. Escribe solo números, por ejemplo 25.50.') : soles !== null ? '' : searching && d.rate === null ? t('Estamos buscando el tipo de cambio. Espera un momento o escríbelo tú.') : t('Falta el tipo de cambio: a cuántos soles está el dólar.')
  return { typed, rate, amountCents: soles, usdCents: d.usd ? typed : null, missing }
}

/** Moneda, monto y, en dólares, el tipo de cambio con el resultado en soles. `beside` va junto al monto. */
export function MoneyFields({ value, fx, onChange, beside }: { value: MoneyDraft; fx: DollarRate; onChange: (v: MoneyDraft) => void; beside?: ReactNode }) {
  const { today } = useApp()
  const { saved } = fx
  const { typed, rate, amountCents } = readMoney(value, fx)
  const auto = value.rate === null && saved !== null
  const hint = fx.searching && value.rate === null ? t('Buscando el tipo de cambio de hoy…') : !auto ? t('Escribe a cuántos soles está el dólar, por ejemplo 3.50.') : saved.date !== today() ? t('Es el último cambio guardado. Corrígelo si ya subió o bajó.') : saved.manual ? t('Es el que usaste hoy. Puedes corregirlo.') : t('Referencia de hoy en internet. Corrígelo si tu banco usó otro.')
  return (
    <>
      <div className="tabs" role="group" aria-label={t('Moneda')}>
        <button type="button" aria-pressed={!value.usd} onClick={() => onChange({ ...value, usd: false })}>S/ {t('Soles')}</button>
        <button type="button" aria-pressed={value.usd} onClick={() => onChange({ ...value, usd: true })}>US$ {t('Dólares')}</button>
      </div>
      <div className="row row--top">
        <label className="field grow">
          <span>{t('Monto')}</span>
          <input className="input" inputMode="decimal" value={value.amount} onChange={e => onChange({ ...value, amount: e.target.value })} placeholder="0.00" autoComplete="off" />
        </label>
        {beside}
      </div>
      {value.usd && (
        <div className="fx">
          <label className="field">
            <span>{t('Tipo de cambio (soles por dólar)')}</span>
            <input className="input" inputMode="decimal" value={rateText(value, saved)} onChange={e => onChange({ ...value, rate: e.target.value })} placeholder="3.50" autoComplete="off" />
          </label>
          <p className="list__sub">{hint}</p>
          {typed && rate && amountCents && <p className="fx__result">{formatUSD(typed)} = <b>{formatPEN(amountCents)}</b></p>}
        </div>
      )}
    </>
  )
}
