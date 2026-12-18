import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PinGate } from './PinGate'
import { hashPin, type StoredPin } from '../security/pin'

async function press(digits: string) {
  for (const d of digits) await userEvent.click(screen.getByRole('button', { name: d }))
}

test('bloquea hasta ingresar el PIN correcto', async () => {
  const s = await hashPin('4821')
  render(<PinGate stored={s} onCreate={() => {}}><p>secreto</p></PinGate>)
  expect(screen.queryByText('secreto')).toBeNull()
  await press('0000')
  expect(await screen.findByText(/PIN incorrecto/i)).toBeInTheDocument()
  await press('4821')
  expect(await screen.findByText('secreto')).toBeInTheDocument()
})

test('primera vez pide crear PIN y confirmarlo', async () => {
  let saved: StoredPin | null = null
  render(<PinGate stored={null} onCreate={s => { saved = s }}><p>secreto</p></PinGate>)
  expect(screen.getByText('Crea tu PIN de 4 dígitos')).toBeInTheDocument()
  await press('1234')
  expect(await screen.findByText('Repite tu PIN')).toBeInTheDocument()
  await press('1234')
  expect(await screen.findByText('secreto')).toBeInTheDocument()
  expect(saved).not.toBeNull()
})
