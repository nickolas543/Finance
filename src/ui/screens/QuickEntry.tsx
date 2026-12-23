import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { accountBalance, balanceText } from '../../domain/accounts'
import { budgetOf, leftText, type BudgetLevel } from '../../domain/budget'
import { periodOf } from '../../domain/dates'
import { findDollars, formatUSD } from '../../domain/dollars'
import { formatPEN } from '../../domain/money'
import { normalize, trimPunct } from '../../domain/parser/normalize'
import { findAccount } from '../../domain/parser/findAccount'
import { CONFIDENCE_THRESHOLD, parseEntry, type ParsedEntry } from '../../domain/parser/parseEntry'
import { categoryTotal } from '../../domain/stats'
import type { Category, Kind, Movement, Transfer } from '../../domain/types'
import { sortCategories } from '../../domain/categories'
import { useApp, useRows } from '../AppContext'
import { useAccountChoices } from '../hooks/useAccounts'
import { rememberRate, useDollarRate } from '../hooks/useDollarRate'
import { useSpeech } from '../hooks/useSpeech'
import { Icon } from '../components/Icon'
import { MoneyFields, readMoney, type MoneyDraft } from '../components/MoneyFields'
import { SaveButton } from '../components/SaveButton'
import { locale, t } from '../../i18n'

export type RemoteParse = (text: string, cats: Category[], today: string) => Promise<ParsedEntry | null>

type Draft = Omit<ParsedEntry, 'amountCents' | 'confidence'> & { raw: string; parsedCategoryId: string | null; money: MoneyDraft; accountId: string | null }

/** Frases de muestra: al tocarlas se ve cómo las entiende la app. Van en español porque así las lee mejor. */
const EXAMPLES = ['50 soles comida', 'ayer 12.50 menú', '20 dólares taxi', 'me pagaron el sueldo 3500']

const STOP = new Set(['gaste', 'pague', 'compre', 'en', 'de', 'del', 'el', 'la', 'los', 'las', 'me', 'mi', 'un', 'una', 'y', 'por', 'para'])

/** Palabra principal de la descripción, para aprenderla como palabra clave. */
function mainWord(description: string): string | null {
  const w = description.split(/\s+/).map(t => normalize(trimPunct(t))).find(t => t.length > 2 && !STOP.has(t) && !/\d/.test(t))
  return w ?? null
}

export function QuickEntry({ remoteParse }: { remoteParse?: RemoteParse }) {
  const { db, repo, today } = useApp()
  const cats = sortCategories(useRows<Category>('categories') ?? [])
  const accounts = useAccountChoices()
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [done, setDone] = useState<{ text: string; level: BudgetLevel } | null>(null)
  const [thinking, setThinking] = useState(false)
  /** Cuántas veces se envió la casilla vacía: cada una repite el aviso. */
  const [empty, setEmpty] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const confirming = draft !== null
  const location = useLocation()
  const rate = useDollarRate(draft?.money.usd ?? false)
  /** Navegación cuya frase ya se interpretó. */
  const handled = useRef<string | null>(null)

  async function interpret(raw: string) {
    const phrase = raw.trim()
    setDone(null)
    if (!phrase) {
      setEmpty(n => n + 1)
      input.current?.focus()
      return
    }
    setEmpty(0)
    // Con varias cuentas, "con Yape" dice con qué se pagó y no es parte de la descripción.
    const paid = accounts.length > 0 ? findAccount(phrase, accounts) : { accountId: null, text: phrase }
    const money = findDollars(paid.text)
    let parsed = parseEntry(money.text, cats, today())
    if (parsed.confidence < CONFIDENCE_THRESHOLD && remoteParse && navigator.onLine) {
      setThinking(true)
      try {
        parsed = (await remoteParse(money.text, cats, today())) ?? parsed
      } finally {
        setThinking(false)
      }
    }
    setDraft({
      kind: parsed.kind,
      categoryId: parsed.categoryId,
      description: parsed.description,
      date: parsed.date,
      raw: phrase,
      parsedCategoryId: parsed.categoryId,
      accountId: paid.accountId,
      money: { amount: parsed.amountCents ? (parsed.amountCents / 100).toFixed(2) : '', usd: money.usd, rate: null },
    })
  }

  /** Sin escribir ninguna frase: el formulario en blanco. */
  function fillIn(kind: Kind) {
    setDone(null)
    setEmpty(0)
    setDraft({ kind, categoryId: null, description: '', date: today(), raw: '', parsedCategoryId: null, accountId: null, money: { amount: '', usd: false, rate: null } })
  }

  // Frase escrita en Inicio: se interpreta apenas cargan las categorías.
  // Puede llegar con esta pantalla ya abierta, por eso se mira cada navegación y no solo la primera.
  useEffect(() => {
    const t = (location.state as { text?: string } | null)?.text
    if (!t || cats.length === 0 || handled.current === location.key) return
    handled.current = location.key
    setText(t)
    void interpret(t)
  })

  // Al confirmar se cierra el teclado del celular y se deja "Guardar" a la vista, encima del menú.
  useEffect(() => {
    if (!confirming) return
    input.current?.blur()
    actions.current?.scrollIntoView?.({ block: 'end' })
  }, [confirming])

  const speech = useSpeech(heard => {
    setText(heard)
    void interpret(heard)
  }, locale())

  function submit(e: FormEvent) {
    e.preventDefault()
    void interpret(text)
  }

  function setKind(kind: Kind) {
    if (!draft) return
    const cat = cats.find(c => c.id === draft.categoryId)
    setDraft({ ...draft, kind, categoryId: cat?.kind === kind ? draft.categoryId : null })
  }

  async function save() {
    if (!draft || !draft.categoryId) return
    const { amountCents, usdCents } = readMoney(draft.money, rate)
    if (!amountCents) return
    const cat = cats.find(c => c.id === draft.categoryId)!
    const account = accounts.find(a => a.id === draft.accountId) ?? accounts[0]
    await repo.saveQuickEntry(
      { kind: draft.kind, amountCents, usdCents, categoryId: draft.categoryId, description: draft.description || cat.name, date: draft.date, accountId: account?.id },
      draft.raw,
    )
    if (usdCents && read?.rate && draft.money.rate !== null) await rememberRate(db, read.rate, today())
    if (draft.categoryId !== draft.parsedCategoryId) {
      const w = mainWord(draft.description)
      if (w) await repo.learnKeyword(draft.categoryId, w)
    }
    const amount = formatPEN(amountCents) + (usdCents ? ` (${formatUSD(usdCents)})` : '')
    const all = await repo.all<Movement>('movements')
    // Con varias cuentas, también dice cómo quedó la que se usó.
    const left = account ? ` ${balanceText({ account, cents: accountBalance(account, all, await repo.all<Transfer>('transfers'), today()) })}.` : ''
    if (draft.kind === 'expense') {
      const month = periodOf(today(), 'month')
      const b = budgetOf(all, cat, month)
      setDone(
        b
          ? { text: t('Guardado. Llevas {a} de {b} en {c} este mes. {d}.{e}', { a: formatPEN(b.spentCents), b: formatPEN(b.budgetCents), c: cat.name, d: leftText(b), e: left }), level: b.level }
          : { text: t('Guardado. Llevas {a} en {b} este mes.{c}', { a: formatPEN(categoryTotal(all, cat.id, month)), b: cat.name, c: left }), level: 'ok' },
      )
    } else {
      setDone({ text: t('Guardado: ingreso de {a} en {b}.{c}', { a: amount, b: cat.name, c: left }), level: 'ok' })
    }
    setDraft(null)
    setText('')
    input.current?.focus()
  }

  const read = draft && readMoney(draft.money, rate)
  const missing = read?.missing || (draft && !draft.categoryId ? t('Falta elegir la categoría: toca una de la lista.') : '')
  const kindCats = draft ? cats.filter(c => c.kind === draft.kind) : []

  return (
    <section>
      <h1>{t('Registrar')}</h1>
      <form onSubmit={submit} className="quick__box">
        <label htmlFor="quick" className="sr-only">{t('¿Qué gastaste o recibiste?')}</label>
        <input
          id="quick"
          ref={input}
          className="quick__input"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={t('Ej: 50 soles comida')}
          autoComplete="off"
          enterKeyHint="go"
          autoFocus
        />
        {speech.supported && (
          <button type="button" className="quick__mic" onClick={speech.start} aria-pressed={speech.listening} aria-label={t('Dictar')}>
            <Icon name="mic" />
          </button>
        )}
        <button type="submit" className="quick__send" aria-label={t('Interpretar')} disabled={thinking}>
          {thinking ? <span className="spin" aria-hidden="true" /> : <Icon name="send" />}
        </button>
      </form>
      {empty > 0 && !text.trim() && !draft && <p key={empty} className="missing" role="alert">{t('Escribe primero cuánto y en qué, por ejemplo: 50 soles comida.')}</p>}

      {done && <p className={`done done--${done.level} quick__done`} role="status"><Icon name={done.level === 'ok' ? 'check' : 'alert'} />{done.text.replaceAll('S/ ', 'S/\u00a0')}</p>}
      {done && <p className="quick__see"><Link to="/movimientos">{t('Ver lo que anotaste')}</Link></p>}
      {!draft && !thinking && (
        <div className="start">
          <p className="quick__hint">{t('Escríbelo como lo dirías y la app llena lo demás. Toca un ejemplo para probar:')}</p>
          <div className="chips">
            {[...EXAMPLES, ...(accounts.length > 0 ? ['50 comida con Yape'] : [])].map(x => (
              <button key={x} type="button" className="chip" onClick={() => { setText(x); void interpret(x) }}>{x}</button>
            ))}
          </div>
          <p className="quick__hint">{t('O llénalo paso a paso:')}</p>
          <div className="start__pair">
            <button type="button" className="btn start__out" onClick={() => fillIn('expense')}><Icon name="arrowDown" />{t('Anotar un gasto')}</button>
            <button type="button" className="btn start__in" onClick={() => fillIn('income')}><Icon name="arrowUp" />{t('Anotar un ingreso')}</button>
          </div>
        </div>
      )}

      {thinking && <p className="muted">{t('Entendiendo la frase…')}</p>}

      {draft && (
        <div className="card" aria-label={t('Confirmar registro')}>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={draft.kind === 'expense'} onClick={() => setKind('expense')}>{t('Gasto')}</button>
            <button type="button" role="tab" aria-selected={draft.kind === 'income'} onClick={() => setKind('income')}>{t('Ingreso')}</button>
          </div>
          <p className="confirm__amount">{draft.money.usd ? (read?.typed ? formatUSD(read.typed) : 'US$ —') : read?.typed ? formatPEN(read.typed) : 'S/ —'}</p>
          <MoneyFields value={draft.money} fx={rate} onChange={money => setDraft({ ...draft, money })} beside={
            <label className="field grow">
              <span>{t('Fecha')}</span>
              <input className="input" type="date" value={draft.date} max={today()} onChange={e => setDraft({ ...draft, date: e.target.value || draft.date })} />
            </label>
          } />
          <p className="field"><span>{t('Categoría')}</span></p>
          <div className="chips" style={{ marginBottom: '1rem' }}>
            {kindCats.map(c => (
              <button key={c.id} type="button" className="chip" aria-pressed={c.id === draft.categoryId} onClick={() => setDraft({ ...draft, categoryId: c.id })}>
                {c.name}
              </button>
            ))}
          </div>
          {accounts.length > 0 && (
            <>
              <p className="field"><span>{draft.kind === 'expense' ? t('Pagaste con') : t('Entró a')}</span></p>
              <div className="chips" style={{ marginBottom: '1rem' }}>
                {accounts.map((a, i) => (
                  <button key={a.id} type="button" className="chip" aria-pressed={draft.accountId ? a.id === draft.accountId : i === 0} onClick={() => setDraft({ ...draft, accountId: a.id })}>
                    {a.name}
                  </button>
                ))}
              </div>
            </>
          )}
          <label className="field">
            <span>{t('Descripción (opcional)')}</span>
            <input className="input" value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} />
          </label>
          <div className="actions confirm__actions" ref={actions}>
            <SaveButton className="grow" missing={missing} onSave={save}>{t('Guardar')}</SaveButton>
            <button type="button" className="btn" onClick={() => setDraft(null)}>{t('Cancelar')}</button>
          </div>
        </div>
      )}
    </section>
  )
}
