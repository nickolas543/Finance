import { v4 as uuid } from 'uuid'
import type { Account, Category, Kind } from './types'

type SeedCat = [name: string, icon: string, color: string, kind: Kind, keywords: string[], system?: 'debts']

const SEED: SeedCat[] = [
  ['Universidad', '🎓', '#4f46e5', 'expense', ['universidad', 'upc', 'usil', 'ciclo', 'matricula', 'facultad', 'credito']],
  ['Pensiones', '🏫', '#0891b2', 'expense', ['pension', 'colegio', 'mensualidad', 'cuota escolar']],
  ['Celulares', '📱', '#7c3aed', 'expense', ['celular', 'recarga', 'plan', 'claro', 'movistar', 'entel', 'bitel', 'chip']],
  ['Casa y servicios', '🏠', '#0d9488', 'expense', ['luz', 'agua', 'internet', 'gas', 'alquiler', 'cable', 'enel', 'sedapal', 'luz del sur', 'mantenimiento']],
  ['Comida', '🍲', '#ea580c', 'expense', ['comida', 'almuerzo', 'menu', 'mercado', 'cena', 'desayuno', 'pollo', 'supermercado', 'plaza vea', 'tottus', 'metro', 'pan', 'chifa', 'polleria']],
  ['Transporte', '🚌', '#2563eb', 'expense', ['taxi', 'combi', 'pasaje', 'gasolina', 'grifo', 'uber', 'didi', 'bus', 'cabify', 'peaje']],
  ['Salud', '💊', '#dc2626', 'expense', ['farmacia', 'medicina', 'doctor', 'consulta', 'clinica', 'inkafarma', 'mifarma', 'dentista', 'analisis']],
  ['Deudas', '💳', '#64748b', 'expense', ['deuda', 'prestamo', 'tarjeta', 'abono'], 'debts'],
  ['Otros', '📦', '#78716c', 'expense', []],
  ['Sueldo', '💼', '#16a34a', 'income', ['sueldo', 'quincena', 'salario', 'pago del trabajo', 'gratificacion', 'cts']],
  ['Negocio', '🏪', '#65a30d', 'income', ['venta', 'negocio', 'vendi']],
  ['Otros ingresos', '💰', '#15803d', 'income', []],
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
  return { id: uuid(), householdId, createdAt: now, updatedAt: now, deletedAt: null, name: 'Principal', type: 'cash', initialCents: 0 }
}
