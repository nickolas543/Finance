import { useState, type FormEvent } from 'react'
import type { ReminderResult } from '../../push/subscribe'
import { useLiveQuery } from 'dexie-react-hooks'
import { sortCategories } from '../../domain/categories'
import type { Category, Kind } from '../../domain/types'
import { hashPin, verifyPin, type StoredPin } from '../../security/pin'
import { useApp, useRows } from '../AppContext'
import { DEFAULT_REMIND_DAYS } from './Bills'
import { useCloud } from '../CloudGate'
import { inTauri } from '../../notify/native'
import { Link } from 'react-router'
import { savePin } from '../../data/pin'
import { exportCsv } from '../../data/exportCsv'
import { ActivationForm } from '../components/Activation'
import { AUTH_ERRORS } from '../Login'
import { CONTACT_EMAIL } from '../Legal'
import { introOn, setIntro } from '../introSetting'
import { saveTextFile } from '../saveFile'

const COLORS = ['#1f4fb5', '#12857a', '#7451d9', '#2f9bd6', '#e0703a', '#c98a12', '#d04a5e', '#3d9a5b', '#b4528f', '#5b6b85']
const REMIND_OPTIONS: [number, string][] = [[7, '7 días antes'], [3, '3 días antes'], [1, '1 día antes'], [0, 'El mismo día']]

function CategoryItem({ c }: { c: Category }) {
  const { repo } = useApp()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(c.name)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await repo.put<Category>('categories', { ...c, name: name.trim() })
    setEditing(false)
  }

  return (
    <li aria-label={c.name}>
      {editing ? (
        <form onSubmit={save} className="cat-edit">
          <label className="field" style={{ margin: 0 }}><span className="sr-only">Nombre</span><input className="input" value={name} onChange={e => setName(e.target.value)} autoFocus /></label>
          <div className="actions">
            <button type="submit" className="btn btn--small btn--primary">Guardar</button>
            <button type="button" className="btn btn--small" onClick={() => { setName(c.name); setEditing(false) }}>Cancelar</button>
            {!c.system && <button type="button" className="btn btn--small btn--danger" onClick={() => void repo.softDelete('categories', c.id)}>Eliminar</button>}
          </div>
        </form>
      ) : (
        <>
          <span className="dot" style={{ background: c.color }} />
          <span className="list__main">{c.name}</span>
          <button type="button" className="btn btn--small" onClick={() => setEditing(true)}>Editar</button>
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
    await repo.put<Category>('categories', { name: name.trim(), icon: '•', color: COLORS[cats.length % COLORS.length], kind, keywords: [] })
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
  const cloud = useCloud()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const stored = (await db.meta.get('pin'))?.value as StoredPin | undefined
    if (stored && !(await verifyPin(current, stored))) return setMsg('El PIN actual no es correcto.')
    if (!/^\d{4}$/.test(next)) return setMsg('El PIN nuevo debe tener 4 números.')
    await savePin(db, await hashPin(next))
    cloud?.syncNow()
    setCurrent('')
    setNext('')
    setMsg(cloud ? 'PIN cambiado. Vale para todos tus equipos.' : 'PIN cambiado.')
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
      <div className="settings">
        <div>
          <PlanCard />
          <Categories />
        </div>
        <div>
          <Reminders />
          <PinChange />
          <IntroSetting />
          <Account />
          <MyData />
        </div>
      </div>
    </section>
  )
}

function IntroSetting() {
  const [on, setOn] = useState(introOn)
  return (
    <div className="card">
      <h2>Al abrir la app</h2>
      <label className="row" style={{ minHeight: '2.6rem' }}>
        <input type="checkbox" checked={on} onChange={e => { setIntro(e.target.checked); setOn(e.target.checked) }} style={{ width: '1.3rem', height: '1.3rem' }} />
        Mostrar la animación de entrada en este equipo
      </label>
    </div>
  )
}

function PlanCard() {
  const plan = useCloud()?.plan
  if (!plan) return null
  const date = plan.until.split('-').reverse().join('/')
  const text = {
    free: 'Finance está activado, sin fecha de vencimiento.',
    trial: `Prueba gratis hasta el ${date} (${plan.daysLeft === 1 ? 'queda 1 día' : `quedan ${plan.daysLeft} días`}).`,
    paid: `Plan activo hasta el ${date}.`,
    expired: `Tu plan terminó el ${date}. Puedes ver, imprimir y descargar tus datos, pero no agregar nuevos.`,
  }[plan.kind]
  return (
    <div className="card">
      <h2>Tu plan</h2>
      <p>{text}</p>
      {plan.kind !== 'free' && <ActivationForm />}
    </div>
  )
}

function MyData() {
  const { repo, today } = useApp()
  const cloud = useCloud()
  const [asking, setAsking] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function remove(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await cloud!.deleteAccount(password)
    } catch (err) {
      const code = err instanceof Error ? err.message : ''
      setError(code === 'invalid_credentials' ? 'La contraseña no es correcta.' : (AUTH_ERRORS[code] ?? 'No se pudo eliminar. Revisa tu conexión e inténtalo otra vez.'))
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <h2>Tus datos</h2>
      <div className="actions">
        <button type="button" className="btn" onClick={() => void exportCsv(repo).then(csv => saveTextFile(`finance-${today()}.csv`, 'text/csv', csv))}>Descargar mis datos</button>
        {cloud && !asking && <button type="button" className="btn btn--danger" onClick={() => setAsking(true)}>Eliminar mi cuenta</button>}
      </div>
      {asking && (
        <form onSubmit={remove} className="danger-zone">
          <p><b>Esto no se puede deshacer.</b> Se borrarán tu cuenta y todos tus registros, en la nube y en este equipo. Si quieres conservarlos, descárgalos antes.</p>
          <label className="field"><span>Escribe tu contraseña para confirmar</span><input className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} autoFocus /></label>
          <p role="alert" className="neg">{error}</p>
          <div className="actions">
            <button type="submit" className="btn btn--danger" disabled={busy || !password}>{busy ? 'Eliminando…' : 'Eliminar para siempre'}</button>
            <button type="button" className="btn" onClick={() => { setAsking(false); setPassword(''); setError('') }}>Cancelar</button>
          </div>
        </form>
      )}
      <p className="muted" style={{ marginBottom: 0 }}><Link to="/privacidad">Política de privacidad</Link> · <Link to="/terminos">Términos de uso</Link> · Ayuda: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
    </div>
  )
}

function Account() {
  const cloud = useCloud()
  const [msg, setMsg] = useState('')
  const leave = async () => {
    setMsg('')
    if ((await cloud!.signOut()) === 'pending') setMsg('Hay registros que aún no se respaldan. Conéctate a internet e inténtalo otra vez para no perderlos.')
  }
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
      <p>Conectado como <b>{cloud.email}</b>. Tus datos se respaldan solos cuando hay internet.</p>
      <div className="actions">
        <button type="button" className="btn" onClick={cloud.syncNow}>Sincronizar ahora</button>
        <button type="button" className="btn" onClick={() => void leave()}>Cerrar sesión</button>
      </div>
      <p className="muted">Al cerrar sesión, los datos se quitan de este equipo. Siguen en tu cuenta.</p>
      {msg && <p role="alert" className="neg">{msg}</p>}
      <PushReminders enable={cloud.enableReminders} />
    </div>
  )
}

const REMINDER_MSG: Record<ReminderResult, string> = {
  ok: 'Listo. Este equipo recibirá un aviso a las 8 a. m. cuando se acerque un pago.',
  denied: 'El permiso de notificaciones está bloqueado. Actívalo en los ajustes del navegador para este sitio.',
  unsupported: 'Este navegador no permite avisos. En iPhone, primero agrega la app a la pantalla de inicio.',
}

function PushReminders({ enable }: { enable: () => Promise<ReminderResult> }) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      setMsg(REMINDER_MSG[await enable()])
    } catch {
      setMsg('No se pudo activar. Revisa tu conexión e inténtalo otra vez.')
    }
    setBusy(false)
  }
  if (inTauri())
    return (
      <div className="reminders">
        <h3>Avisos de pagos</h3>
        <p className="muted">Esta app te avisa con una notificación del sistema cuando se acerca un pago. La primera vez el equipo te pedirá permiso.</p>
      </div>
    )
  return (
    <div className="reminders">
      <h3>Avisos de pagos</h3>
      <p className="muted">Recibe en este equipo un aviso cuando se acerque la fecha de un pago, aunque la app esté cerrada.</p>
      <button type="button" className="btn" disabled={busy} onClick={() => void run()}>Activar avisos en este equipo</button>
      {msg && <p role="status">{msg}</p>}
    </div>
  )
}
