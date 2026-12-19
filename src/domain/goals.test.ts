import { goalAdvice, goalsThisMonth, goalStatus, goalStatuses, goalsTotal } from './goals'
import type { Goal, GoalDeposit } from './types'

const TODAY = '2026-12-19'
const base = { householdId: 'h', createdAt: '2026-01-01', updatedAt: '', deletedAt: null }
const goal = (p: Partial<Goal> = {}): Goal => ({ ...base, id: 'g', name: 'Universidad', targetCents: 300000, initialCents: 0, dueDate: '2027-03-15', ...p })
let n = 0
const dep = (amountCents: number, p: Partial<GoalDeposit> = {}): GoalDeposit => ({ ...base, id: `d${++n}`, goalId: 'g', amountCents, date: TODAY, ...p })
const advice = (g: Goal, deps: GoalDeposit[] = [], today = TODAY) => goalAdvice(goalStatus(g, deps, today))

test('reparte lo que falta entre los meses que quedan, sin contar el mes en que se necesita', () => {
  expect(goalStatus(goal(), [], TODAY)).toMatchObject({ months: 3, monthlyCents: 100000, dueNowCents: 100000, savedCents: 0, pct: 0, state: 'active' })
  expect(advice(goal())).toBe('Separa S/ 1,000.00 al mes para llegar.')
})

test('la cuota del mes no cambia al aportar, y al mes siguiente se recalcula', () => {
  const part = [dep(40000)]
  expect(goalStatus(goal(), part, TODAY)).toMatchObject({ monthlyCents: 100000, dueNowCents: 60000 })
  expect(advice(goal(), part)).toBe('Este mes te falta separar S/ 600.00.')
  expect(advice(goal(), [...part, dep(60000)])).toBe('Ya separaste lo de este mes.')
  expect(goalStatus(goal(), part, '2027-01-02')).toMatchObject({ months: 2, monthlyCents: 130000, dueNowCents: 130000 })
})

test('la cuota se redondea a soles hacia arriba y nunca pide más de lo que falta', () => {
  expect(goalStatus(goal({ targetCents: 100000 }), [], TODAY).monthlyCents).toBe(33400)
  expect(goalStatus(goal({ targetCents: 1050, dueDate: '2026-12-30' }), [], TODAY)).toMatchObject({ months: 1, dueNowCents: 1050 })
})

test('lo que ya se tenía cuenta como separado, pero no como aporte de este mes', () => {
  const g = goal({ initialCents: 150000 })
  expect(goalStatus(g, [], TODAY)).toMatchObject({ savedCents: 150000, pct: 50, monthlyCents: 50000, dueNowCents: 50000 })
  expect(goalsThisMonth([g], [], TODAY)).toBe(0)
})

test('sacar dinero baja lo separado, los borrados y los de otra meta no cuentan, y nunca es negativo', () => {
  const deps = [dep(50000), dep(-20000), dep(999, { deletedAt: 'x' }), dep(999, { goalId: 'otra' })]
  expect(goalStatus(goal(), deps, TODAY).savedCents).toBe(30000)
  expect(goalStatus(goal(), [dep(100), dep(-100), dep(-100)], TODAY).savedCents).toBe(0)
})

test('cumplida, vencida y sin fecha', () => {
  expect(goalStatus(goal(), [dep(300000)], TODAY)).toMatchObject({ state: 'done', pct: 100, leftCents: 0, dueNowCents: 0 })
  expect(goalStatus(goal(), [dep(299999)], TODAY)).toMatchObject({ pct: 99, state: 'active' })
  expect(advice(goal(), [dep(300000)])).toBe('¡Meta cumplida!')
  expect(advice(goal({ dueDate: '2026-12-18' }))).toBe('La fecha ya pasó. Te faltan S/ 3,000.00.')
  expect(advice(goal({ dueDate: TODAY }))).toBe('Separa S/ 3,000.00 este mes para llegar.')
  expect(advice(goal({ dueDate: null }))).toBe('Te faltan S/ 3,000.00. Separa cuando puedas.')
})

test('orden: fecha más cercana, sin fecha y cumplidas; el total no cuenta las eliminadas', () => {
  const goals = [
    goal({ id: 'lista', initialCents: 300000, dueDate: '2026-12-20' }), goal({ id: 'libre', dueDate: null, initialCents: 100 }),
    goal({ id: 'pronto' }), goal({ id: 'borrada', deletedAt: 'x', initialCents: 999 }),
  ]
  const rows = goalStatuses(goals, [], TODAY)
  expect(rows.map(r => r.goal.id)).toEqual(['pronto', 'libre', 'lista'])
  expect(goalsTotal(rows)).toBe(300100)
})
