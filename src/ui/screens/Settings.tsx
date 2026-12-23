import { useState, type FormEvent } from 'react'
import type { ReminderResult } from '../../push/subscribe'
import { useLiveQuery } from 'dexie-react-hooks'
import { sortCategories } from '../../domain/categories'
import type { Category, Kind } from '../../domain/types'
import { hashPin, verifyPin, type StoredPin } from '../../security/pin'
import { useApp, useRows } from '../AppContext'
import { DEFAULT_REMIND_DAYS } from './Bills'
import { useCloud, type SyncState } from '../CloudGate'
import { Icon, type IconName } from '../components/Icon'
import { toast } from '../toast'
import { inTauri } from '../../notify/native'
import { Link } from 'react-router'
import { savePin } from '../../data/pin'
import { exportCsv } from '../../data/exportCsv'
import { ActivationForm } from '../components/Activation'
import { authError } from '../Login'
import { ContactLinks } from '../contact'
import { introOn, setIntro } from '../introSetting'
import { saveTextFile } from '../saveFile'
import { t, tk } from '../../i18n'
import { LangPicker } from '../components/LangPicker'

const COLORS = ['#1f4fb5', '#12857a', '#7451d9', '#2f9bd6', '#e0703a', '#c98a12', '#d04a5e', '#3d9a5b', '#b4528f', '#5b6b85']
const REMIND_OPTIONS: [number, string][] = [[7, tk('7 días antes')], [3, tk('3 días antes')], [1, tk('1 día antes')], [0, tk('El mismo día')]]

function CategoryItem({ c }: { c: Category }) {
  const { repo } = useApp()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(c.name)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await repo.put<Category>('categories', { ...c, name: name.trim() })
    toast(t('Cambios guardados'))
    setEditing(false)
  }

  return (
    <li aria-label={c.name}>
      {editing ? (
        <form onSubmit={save} className="cat-edit">
          <label className="field" style={{ margin: 0 }}><span className="sr-only">{t('Nombre')}</span><input className="input" value={name} onChange={e => setName(e.target.value)} autoFocus /></label>
          <div className="actions">
            <button type="submit" className="btn btn--small btn--primary">{t('Guardar')}</button>
            <button type="button" className="btn btn--small" onClick={() => { setName(c.name); setEditing(false) }}>{t('Cancelar')}</button>
            {!c.system && <button type="button" className="btn btn--small btn--danger" onClick={() => void repo.softDelete('categories', c.id).then(() => toast(t('Eliminaste {a}', { a: c.name }), () => void repo.restore('categories', c.id)))}>{t('Eliminar')}</button>}
          </div>
        </form>
      ) : (
        <>
          <span className="dot" style={{ background: c.color }} />
          <span className="list__main">{c.name}</span>
          <button type="button" className="btn btn--small" onClick={() => setEditing(true)}>{t('Editar')}</button>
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
    if (!name.trim()) return toast(t('Escribe primero el nombre de la categoría'))
    await repo.put<Category>('categories', { name: name.trim(), icon: '•', color: COLORS[cats.length % COLORS.length], kind, keywords: [] })
    toast(t('Categoría agregada'))
    setName('')
  }

  return (
    <div className="card">
      <h2>{t('Categorías')}</h2>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={kind === 'expense'} onClick={() => setKind('expense')}>{t('Gastos')}</button>
        <button type="button" role="tab" aria-selected={kind === 'income'} onClick={() => setKind('income')}>{t('Ingresos')}</button>
      </div>
      <form onSubmit={add} className="row" style={{ marginBottom: '0.5rem' }}>
        <label className="field grow" style={{ margin: 0 }}><span className="sr-only">{t('Nueva categoría')}</span><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder={t('Nueva categoría')} /></label>
        <button type="submit" className="btn btn--primary">{t('Agregar')}</button>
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
    if (stored && !(await verifyPin(current, stored))) return setMsg(t('El PIN actual no es correcto.'))
    if (!/^\d{4}$/.test(next)) return setMsg(t('El PIN nuevo debe tener 4 números.'))
    await savePin(db, await hashPin(next))
    cloud?.syncNow()
    setCurrent('')
    setNext('')
    setMsg(cloud ? 'PIN cambiado. Vale para todos tus equipos.' : 'PIN cambiado.')
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>{t('PIN de acceso')}</h2>
      <div className="row">
        <label className="field grow"><span>{t('PIN actual')}</span><input className="input" type="password" inputMode="numeric" maxLength={4} value={current} onChange={e => setCurrent(e.target.value)} /></label>
        <label className="field grow"><span>{t('PIN nuevo')}</span><input className="input" type="password" inputMode="numeric" maxLength={4} value={next} onChange={e => setNext(e.target.value)} /></label>
      </div>
      <p role="status" className="muted">{msg}</p>
      <button type="submit" className="btn btn--primary">{t('Cambiar PIN')}</button>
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
      <h2>{t('Avisos de pagos')}</h2>
      <p className="muted">{t('Para los pagos nuevos, avisarme:')}</p>
      {REMIND_OPTIONS.map(([d, label]) => (
        <label key={d} className="row" style={{ minHeight: '2.6rem' }}>
          <input type="checkbox" checked={days.includes(d)} onChange={() => void toggle(d)} style={{ width: '1.3rem', height: '1.3rem' }} />
          {t(label)}
        </label>
      ))}
    </div>
  )
}

export function Settings() {
  return (
    <section>
      <h1>{t('Ajustes')}</h1>
      <div className="settings">
        <div>
          <PlanCard />
          <div className="card">
            <h2>{t('Idioma')}</h2>
            <LangPicker />
          </div>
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
      <h2>{t('Al abrir la app')}</h2>
      <label className="row" style={{ minHeight: '2.6rem' }}>
        <input type="checkbox" checked={on} onChange={e => { setIntro(e.target.checked); setOn(e.target.checked) }} style={{ width: '1.3rem', height: '1.3rem' }} />
        {t('Mostrar la animación de entrada en este equipo')}
      </label>
    </div>
  )
}

function PlanCard() {
  const plan = useCloud()?.plan
  if (!plan) return null
  const date = plan.until.split('-').reverse().join('/')
  const text = {
    free: t('Finance está activado, sin fecha de vencimiento.'),
    trial: t('Prueba gratis hasta el {a} ({b}).', { a: date, b: plan.daysLeft === 1 ? 'queda 1 día' : `quedan ${plan.daysLeft} días` }),
    paid: t('Plan activo hasta el {a}.', { a: date }),
    expired: t('Tu plan terminó el {a}. Puedes ver, imprimir y descargar tus datos, pero no agregar nuevos.', { a: date }),
  }[plan.kind]
  return (
    <div className="card">
      <h2>{t('Tu plan')}</h2>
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
      setError(code === 'invalid_credentials' ? t('La contraseña no es correcta.') : (authError(code) ?? t('No se pudo eliminar. Revisa tu conexión e inténtalo otra vez.')))
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <h2>{t('Tus datos')}</h2>
      <div className="actions">
        <button type="button" className="btn" onClick={() => void exportCsv(repo).then(csv => saveTextFile(`finance-${today()}.csv`, 'text/csv', csv))}>{t('Descargar mis datos')}</button>
        {cloud && !asking && <button type="button" className="btn btn--danger" onClick={() => setAsking(true)}>{t('Eliminar mi cuenta')}</button>}
      </div>
      {asking && (
        <form onSubmit={remove} className="danger-zone">
          <p><b>{t('Esto no se puede deshacer.')}</b>{' '}{t('Se borrarán tu cuenta y todos tus registros, en la nube y en este equipo. Si quieres conservarlos, descárgalos antes.')}</p>
          <label className="field"><span>{t('Escribe tu contraseña para confirmar')}</span><input className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} autoFocus /></label>
          <p role="alert" className="neg">{error}</p>
          <div className="actions">
            <button type="submit" className="btn btn--danger" disabled={busy || !password}>{busy ? t('Eliminando…') : t('Eliminar para siempre')}</button>
            <button type="button" className="btn" onClick={() => { setAsking(false); setPassword(''); setError('') }}>{t('Cancelar')}</button>
          </div>
        </form>
      )}
      <p className="muted" style={{ marginBottom: 0 }}><Link to="/privacidad">{t('Política de privacidad')}</Link> · <Link to="/terminos">{t('Términos de uso')}</Link> · {t('Ayuda:')} <ContactLinks /></p>
    </div>
  )
}

const BACKUP: Record<SyncState, { icon: IconName; text: string }> = {
  ok: { icon: 'check', text: tk('Todo está respaldado') },
  syncing: { icon: 'sync', text: tk('Respaldando…') },
  offline: { icon: 'offline', text: tk('Sin internet. Se respaldará solo cuando vuelva.') },
  error: { icon: 'alert', text: tk('No se pudo respaldar. Revisa tu internet e inténtalo otra vez.') },
}

function Account() {
  const cloud = useCloud()
  const [msg, setMsg] = useState('')
  const leave = async () => {
    setMsg('')
    if ((await cloud!.signOut()) === 'pending') setMsg(t('Hay registros que aún no se respaldan. Conéctate a internet e inténtalo otra vez para no perderlos.'))
  }
  if (!cloud) {
    return (
      <div className="card">
        <h2>{t('Respaldo')}</h2>
        <p className="muted">{t('Esta copia de la app guarda los datos solo en este equipo.')}</p>
      </div>
    )
  }
  return (
    <div className="card">
      <h2>{t('Cuenta y respaldo')}</h2>
      <p>{t('Conectado como')}{' '}<b>{cloud.email}</b>. {t('Tus datos se respaldan solos cuando hay internet.')}</p>
      <p className={`backup backup--${cloud.state}`} role="status"><Icon name={BACKUP[cloud.state].icon} size={20} />{t(BACKUP[cloud.state].text)}</p>
      <div className="actions">
        <button type="button" className="btn" disabled={cloud.state === 'syncing'} onClick={cloud.syncNow}>{t('Respaldar ahora')}</button>
        <button type="button" className="btn" onClick={() => void leave()}>{t('Cerrar sesión')}</button>
      </div>
      <p className="muted">{t('Al cerrar sesión, los datos se quitan de este equipo. Siguen en tu cuenta.')}</p>
      {msg && <p role="alert" className="neg">{msg}</p>}
      <PushReminders enable={cloud.enableReminders} />
    </div>
  )
}

const REMINDER_MSG: Record<ReminderResult, string> = {
  ok: tk('Listo. Este equipo recibirá un aviso a las 8 a. m. cuando se acerque un pago.'),
  denied: tk('El permiso de notificaciones está bloqueado. Actívalo en los ajustes del navegador para este sitio.'),
  unsupported: tk('Este navegador no permite avisos. En iPhone, primero agrega la app a la pantalla de inicio.'),
}

function PushReminders({ enable }: { enable: () => Promise<ReminderResult> }) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      setMsg(t(REMINDER_MSG[await enable()]))
    } catch {
      setMsg(t('No se pudo activar. Revisa tu conexión e inténtalo otra vez.'))
    }
    setBusy(false)
  }
  if (inTauri())
    return (
      <div className="reminders">
        <h3>{t('Avisos de pagos')}</h3>
        <p className="muted">{t('Esta app te avisa con una notificación del sistema cuando se acerca un pago. La primera vez el equipo te pedirá permiso.')}</p>
      </div>
    )
  return (
    <div className="reminders">
      <h3>{t('Avisos de pagos')}</h3>
      <p className="muted">{t('Recibe en este equipo un aviso cuando se acerque la fecha de un pago, aunque la app esté cerrada.')}</p>
      <button type="button" className="btn" disabled={busy} onClick={() => void run()}>{t('Activar avisos en este equipo')}</button>
      {msg && <p role="status">{msg}</p>}
    </div>
  )
}
