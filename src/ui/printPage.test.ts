import { afterEach, expect, test, vi } from 'vitest'
import { printPage } from './printPage'

const w = window as { FinancePrint?: { print(title: string): void } }
afterEach(() => {
  delete w.FinancePrint
  vi.restoreAllMocks()
})

test('en Android usa la impresión del sistema', () => {
  const native = vi.fn()
  const web = vi.spyOn(window, 'print').mockImplementation(() => {})
  w.FinancePrint = { print: native }
  printPage('Finance 2026-12')
  expect(native).toHaveBeenCalledWith('Finance 2026-12')
  expect(web).not.toHaveBeenCalled()
})

test('en la PC usa window.print', () => {
  const web = vi.spyOn(window, 'print').mockImplementation(() => {})
  printPage('Finance 2026-12')
  expect(web).toHaveBeenCalledOnce()
})
