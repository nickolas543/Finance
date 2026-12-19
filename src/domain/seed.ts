import { v4 as uuid } from 'uuid'
import { SEED_NAME } from './accounts'
import type { Account, Category, Kind } from './types'

type SeedCat = [name: string, icon: string, color: string, kind: Kind, keywords: string[], system?: 'debts']

const SEED: SeedCat[] = [
  ['Universidad', '🎓', '#1f4fb5', 'expense', ['universidad', 'upc', 'usil', 'ciclo', 'matricula', 'facultad', 'credito']],
  ['Pensiones', '🏫', '#12857a', 'expense', ['pension', 'colegio', 'mensualidad', 'cuota escolar']],
  ['Celulares', '📱', '#7451d9', 'expense', ['celular', 'recarga', 'plan', 'claro', 'movistar', 'entel', 'bitel', 'chip']],
  ['Casa y servicios', '🏠', '#2f9bd6', 'expense', ['luz', 'agua', 'internet', 'gas', 'alquiler', 'cable', 'enel', 'sedapal', 'luz del sur', 'mantenimiento']],
  ['Comida', '🍲', '#e0703a', 'expense', ['comida', 'almuerzo', 'menu', 'mercado', 'cena', 'desayuno', 'pollo', 'supermercado', 'plaza vea', 'tottus', 'metro', 'pan', 'chifa', 'polleria']],
  ['Transporte', '🚌', '#c98a12', 'expense', ['taxi', 'combi', 'pasaje', 'gasolina', 'grifo', 'uber', 'didi', 'bus', 'cabify', 'peaje']],
  ['Salud', '💊', '#d04a5e', 'expense', ['farmacia', 'medicina', 'doctor', 'consulta', 'clinica', 'inkafarma', 'mifarma', 'dentista', 'analisis']],
  ['Deudas', '💳', '#5b6b85', 'expense', ['deuda', 'prestamo', 'tarjeta', 'abono'], 'debts'],
  ['Otros', '📦', '#9aa6b8', 'expense', []],
  ['Sueldo', '💼', '#0f7f74', 'income', ['sueldo', 'quincena', 'salario', 'pago del trabajo', 'gratificacion', 'cts']],
  ['Negocio', '🏪', '#3d9a5b', 'income', ['venta', 'negocio', 'vendi']],
  ['Otros ingresos', '💰', '#6fb7a8', 'income', []],
]

export function seedCategories(householdId: string, now: string): Category[] {
  return SEED.map(([name, icon, color, kind, keywords, system]) => ({
    id: uuid(),
    householdId,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    name,
    icon,
    color,
    kind,
    keywords,
    ...(system ? { system } : {}),
  }))
}

export function seedAccount(householdId: string, now: string): Account {
  return { id: uuid(), householdId, createdAt: now, updatedAt: now, deletedAt: null, name: SEED_NAME, type: 'cash', initialCents: 0 }
}
