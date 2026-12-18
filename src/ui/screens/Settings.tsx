import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { sortCategories } from '../../domain/categories'
import type { Category, Kind } from '../../domain/types'
import { hashPin, verifyPin, type StoredPin } from '../../security/pin'
import { useApp, useRows } from '../AppContext'
import { DEFAULT_REMIND_DAYS } from './Bills'
import { useCloud } from '../CloudGate'

const COLORS = ['#4f46e5', '#0891b2', '#7c3aed', '#0d9488', '#ea580c', '#2563eb', '#dc2626', '#65a30d', '#db2777', '#ca8a04']
const REMIND_OPTIONS: [number, string][] = [[7, '7 días antes'], [3, '3 días antes'], [1, '1 día antes'], [0, 'El mismo día']]

function CategoryItem({ c }: { c: Category }) {
  const { repo } = useApp()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(c.name)
  const [icon, setIcon] = useState(c.icon)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await repo.put<Category>('categories', { ...c, name: name.trim(), icon: icon || c.icon })
    setEditing(false)
  }

  return (
    <li aria-label={c.name}>
      {editing ? (
        <form onSubmit={save} className="row grow">
          <label className="field" style={{ width: '4rem', margin: 0 }}><span className="sr-only">Ícono</span><input className="input" value={icon} onChange={e => setIcon(e.target.value)} /></label>
          <label className="field grow" style={{ margin: 0 }}><span className="sr-only">Nombre</span><input className="input" value={name} onChange={e => setName(e.target.value)} autoFocus /></label>
          <button type="submit" className="btn btn--small btn--primary">Listo</button>
        </form>
      ) : (
        <>
          <span className="list__icon" aria-hidden="true">{c.icon}</span>
          <span className="dot" style={{ background: c.color }} />
          <span className="list__main">{c.name}</span>
          <button type="button" className="btn btn--small" onClick={() => setEditing(true)}>Renombrar</button>
          {!c.system && <button type="button" className="btn btn--small btn--danger" onClick={() => void repo.softDelete('categories', c.id)}>Eliminar</button>}
        </>
      )}
    </li>
  )
}

function Categories() {
  const { repo } = useApp()
  const cats = sortCategories(useRows<Category>('categories') ?? [])
  const [kind, setKind] = useState<Kind>('expense')
  const [name, setName] = useState('')

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await repo.put<Category>('categories', { name: name.trim(), icon: '🏷️', color: COLORS[cats.length % COLORS.length], kind, keywords: [] })
    setName('')
  }

  return (
    <div className="card">
      <h2>Categorías</h2>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={kind === 'expense'} onClick={() => setKind('expense')}>Gastos</button>
        <button type="button" role="tab" aria-selected={kind === 'income'} onClick={() => setKind('income')}>Ingresos</button>
      </div>
      <form onSubmit={add} className="row" style={{ marginBottom: '0.5rem' }}>
        <label className="field grow" style={{ margin: 0 }}><span className="sr-only">Nueva categoría</span><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Nueva categoría" /></label>
        <button type="submit" className="btn btn--primary">Agregar</button>
      </form>
      <ul className="list">{cats.filter(c => c.kind === kind).map(c => <CategoryItem key={c.id} c={c} />)}</ul>
    </div>
  )
}

function PinChange() {
  const { db } = useApp()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const stored = (await db.meta.get('pin'))?.value as StoredPin | undefined
    if (stored && !(await verifyPin(current, stored))) return setMsg('El PIN actual no es correcto.')
    if (!/^\d{4}$/.test(next)) return setMsg('El PIN nuevo debe tener 4 números.')
    await db.meta.put({ key: 'pin', value: await hashPin(next) })
    setCurrent('')
    setNext('')
    setMsg('PIN cambiado.')
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>PIN de acceso</h2>
      <div className="row">
        <label className="field grow"><span>PIN actual</span><input className="input" type="password" inputMode="numeric" maxLength={4} value={current} onChange={e => setCurrent(e.target.value)} /></label>
        <label className="field grow"><span>PIN nuevo</span><input className="input" type="password" inputMode="numeric" maxLength={4} value={next} onChange={e => setNext(e.target.value)} /></label>
      </div>
      <p role="status" className="muted">{msg}</p>
      <button type="submit" className="btn btn--primary">Cambiar PIN</button>
    </form>
  )
}

function Reminders() {
  const { db } = useApp()
  const days = useLiveQuery(async () => ((await db.meta.get('remindDays'))?.value as number[] | undefined) ?? DEFAULT_REMIND_DAYS, [db])
  if (!days) return null

  async function toggle(d: number) {
    const next = (days!.includes(d) ? days!.filter(x => x !== d) : [...days!, d]).sort((a, b) => b - a)
    await db.meta.put({ key: 'remindDays', value: next })
  }

  return (
    <div className="card">
      <h2>Avisos de pagos</h2>
      <p className="muted">Para los pagos nuevos, avisarme:</p>
      {REMIND_OPTIONS.map(([d, label]) => (
        <label key={d} className="row" style={{ minHeight: '2.6rem' }}>
          <input type="checkbox" checked={days.includes(d)} onChange={() => void toggle(d)} style={{ width: '1.3rem', height: '1.3rem' }} />
          {label}
        </label>
      ))}
    </div>
  )
}

export function Settings() {
  return (
    <section>
      <h1>Ajustes</h1>
      <Categories />
      <Reminders />
      <PinChange />
      <Account />
    </section>
  )
}

function Account() {
  const cloud = useCloud()
  if (!cloud) {
    return (
      <div className="card">
        <h2>Respaldo</h2>
        <p className="muted">Esta copia de la app guarda los datos solo en este equipo.</p>
      </div>
    )
  }
  return (
    <div className="card">
      <h2>Cuenta y respaldo</h2>
      <p>Conectado como <b>{cloud.email}</b>. Los datos se respaldan solos cada minuto cuando hay internet.</p>
      <div className="actions">
        <button type="button" className="btn" onClick={cloud.syncNow}>Sincronizar ahora</button>
        <button type="button" className="btn btn--danger" onClick={() => void cloud.signOut()}>Cerrar sesión</button>
      </div>
    </div>
  )
}
