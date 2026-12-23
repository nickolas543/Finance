import { useState } from 'react'
import { sortCategories } from '../../domain/categories'
import { shortDate } from '../../domain/dates'
import { formatUSD, rateOf } from '../../domain/dollars'
import { formatPEN } from '../../domain/money'
import { normalize } from '../../domain/parser/normalize'
import type { Account, Category, Kind, Movement } from '../../domain/types'
import { useApp, useRows } from '../AppContext'
import { AccountField } from '../components/AccountField'
import { Money } from '../components/Money'
import { MoneyFields, readMoney, type MoneyDraft } from '../components/MoneyFields'
import { SaveButton } from '../components/SaveButton'
import { rememberRate, useDollarRate } from '../hooks/useDollarRate'
import { toast } from '../toast'
import { t } from '../../i18n'

type KindFilter = 'all' | Kind

function Editor({ m, cats, onClose }: { m: Movement; cats: Category[]; onClose: () => void }) {
  const { db, repo, today } = useApp()
  const [money, setMoney] = useState<MoneyDraft>({ amount: ((m.usdCents ?? m.amountCents) / 100).toFixed(2), usd: !!m.usdCents, rate: rateOf(m) || null })
  const [description, setDescription] = useState(m.description)
  const [categoryId, setCategoryId] = useState(m.categoryId)
  const [date, setDate] = useState(m.date)
  const [accountId, setAccountId] = useState(m.accountId)
  const [confirming, setConfirming] = useState(false)
  const rate = useDollarRate(money.usd && money.rate === null)
  const read = readMoney(money, rate)

  async function save() {
    if (!read.amountCents) return
    // Un movimiento en soles no lleva el campo de dólares, salvo que antes lo tuviera.
    const usd = read.usdCents || m.usdCents ? { usdCents: read.usdCents } : {}
    await repo.put<Movement>('movements', { ...m, amountCents: read.amountCents, ...usd, description, categoryId, date, accountId })
    if (read.rate && money.rate !== null && money.rate !== rateOf(m)) await rememberRate(db, read.rate, today())
    toast(t('Cambios guardados'))
    onClose()
  }

  async function remove() {
    await repo.softDelete('movements', m.id)
    toast(t('Movimiento eliminado'), () => void repo.restore('movements', m.id))
    onClose()
  }

  return (
    <section className="card" aria-label={t('Editar movimiento')}>
      <h2>{m.kind === 'expense' ? t('Editar gasto') : t('Editar ingreso')}</h2>
      {m.rawText && <p className="muted">{t('Escribiste: “')}{m.rawText}”</p>}
      <MoneyFields value={money} fx={rate} onChange={setMoney} />
      <label className="field">
        <span>{t('Descripción')}</span>
        <input className="input" value={description} onChange={e => setDescription(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('Categoría del movimiento')}</span>
        <select className="input" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
          {cats.filter(c => c.kind === m.kind).map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <AccountField label={m.kind === 'expense' ? t('Pagaste con') : t('Entró a')} value={accountId} onChange={setAccountId} />
      <label className="field">
        <span>{t('Fecha')}</span>
        <input className="input" type="date" value={date} onChange={e => setDate(e.target.value || date)} />
      </label>
      {confirming ? (
        <div className="card" style={{ background: 'var(--danger-soft)' }}>
          <p>{t('Este movimiento irá a la papelera. Podrás recuperarlo durante 30 días.')}</p>
          <div className="actions">
            <button type="button" className="btn btn--danger" onClick={() => void remove()}>{t('Sí, eliminar')}</button>
            <button type="button" className="btn" onClick={() => setConfirming(false)}>{t('No')}</button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <SaveButton missing={read.missing} onSave={save}>{t('Guardar cambios')}</SaveButton>
          <button type="button" className="btn" onClick={onClose}>{t('Cancelar')}</button>
          <button type="button" className="btn btn--danger" onClick={() => setConfirming(true)}>{t('Eliminar')}</button>
        </div>
      )}
    </section>
  )
}

export function Movements() {
  const { repo } = useApp()
  const movements = useRows<Movement>('movements', { includeDeleted: true })
  const cats = sortCategories(useRows<Category>('categories') ?? [])
  const accounts = useRows<Account>('accounts') ?? []
  const [q, setQ] = useState('')
  const [catId, setCatId] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [trash, setTrash] = useState(false)
  const [editing, setEditing] = useState<Movement | null>(null)

  if (!movements) return <p className="loading">{t('Cargando…')}</p>
  const catById = new Map(cats.map(c => [c.id, c]))
  const accountName = new Map(accounts.length > 1 ? accounts.map(a => [a.id, a.name]) : [])

  if (editing) return <Editor m={editing} cats={cats} onClose={() => setEditing(null)} />

  const nq = normalize(q.trim())
  const shown = movements
    .filter(m => (trash ? m.deletedAt !== null : m.deletedAt === null))
    .filter(m => kind === 'all' || m.kind === kind)
    .filter(m => !catId || m.categoryId === catId)
    .filter(m => {
      if (!nq) return true
      const hay = normalize(`${m.description} ${catById.get(m.categoryId)?.name ?? ''} ${m.rawText ?? ''} ${accountName.get(m.accountId) ?? ''} ${formatPEN(m.amountCents)} ${m.usdCents ? `${formatUSD(m.usdCents)} dolares` : ''}`)
      return hay.includes(nq)
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const trashCount = movements.filter(m => m.deletedAt !== null).length

  return (
    <section>
      <h1>{trash ? t('Papelera') : t('Movimientos')}</h1>
      <p className="lead">{trash ? t('Lo que eliminaste se guarda aquí 30 días. Toca Restaurar para recuperarlo.') : t('Todo lo que anotaste. Toca Editar para corregirlo o eliminarlo.')}</p>
      <div className="tabs" role="tablist">
        {(['all', 'expense', 'income'] as const).map(k => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}>
            {k === 'all' ? t('Todos') : k === 'expense' ? t('Gastos') : t('Ingresos')}
          </button>
        ))}
      </div>
      <div className="row" style={{ flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        <label className="field grow">
          <span>{t('Buscar')}</span>
          <input className="input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Ej: taxi, pensión, 50')} />
        </label>
        <label className="field grow">
          <span>{t('Categoría')}</span>
          <select className="input" value={catId} onChange={e => setCatId(e.target.value)}>
            <option value="">{t('Todas')}</option>
            {cats.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="card">
        {shown.length === 0 ? (
          <p className="empty">{(trash ? trashCount : movements.length - trashCount) > 0 ? t('No hay movimientos con esos filtros.') : trash ? t('La papelera está vacía.') : t('Aún no anotaste nada. Toca Registrar para empezar.')}</p>
        ) : (
          <ul className="list" aria-label={t('Movimientos')}>
            {shown.map(m => {
              const c = catById.get(m.categoryId)
              return (
                <li key={m.id}>
                  <span className="dot" style={{ background: c?.color }} />
                  <div className="list__main">
                    <p className="list__title">{m.description || c?.name}</p>
                    <p className="list__sub">{shortDate(m.date)} · {c?.name}{accountName.has(m.accountId) && ` · ${accountName.get(m.accountId)}`}</p>
                    {!!m.usdCents && <p className="list__sub">{t('{a} a {b} soles', { a: formatUSD(m.usdCents), b: rateOf(m) })}</p>}
                  </div>
                  <span className={`list__amount ${m.kind === 'income' ? 'pos' : ''}`}>
                    {m.kind === 'income' ? '+' : '−'}<Money cents={m.amountCents} />
                  </span>
                  {trash ? (
                    <button type="button" className="btn btn--small" onClick={() => void repo.restore('movements', m.id).then(() => toast(t('Movimiento restaurado')))}>{t('Restaurar')}</button>
                  ) : (
                    <button type="button" className="btn btn--small" aria-label={t('Editar {a}', { a: m.description })} onClick={() => setEditing(m)}>{t('Editar')}</button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <button type="button" className="btn" onClick={() => setTrash(t => !t)}>
        {trash ? t('← Volver a movimientos') : t('Papelera ({a})', { a: trashCount })}
      </button>
    </section>
  )
}
