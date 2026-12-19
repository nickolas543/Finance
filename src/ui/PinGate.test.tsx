import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PinGate } from './PinGate'
import { hashPin, verifyPin, type StoredPin } from '../security/pin'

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

test('olvidé mi PIN: pide la contraseña y deja crear otro', async () => {
  const s = await hashPin('4821')
  const saved: StoredPin[] = []
  const check = async (p: string) => { if (p !== 'clave-segura') throw new Error('invalid_credentials') }
  render(<PinGate stored={s} onCreate={p => saved.push(p)} recovery={{ check, signOut: async () => 'pending' }}><p>secreto</p></PinGate>)
  await userEvent.click(screen.getByRole('button', { name: 'Olvidé mi PIN' }))
  await userEvent.click(screen.getByRole('button', { name: 'Tampoco recuerdo mi contraseña' }))
  expect(await screen.findByText(/aún no se respaldan/)).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Contraseña'), 'mala')
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  expect(await screen.findByText('La contraseña no es correcta.')).toBeInTheDocument()
  expect(screen.queryByText('secreto')).toBeNull()
  await userEvent.clear(screen.getByLabelText('Contraseña'))
  await userEvent.type(screen.getByLabelText('Contraseña'), 'clave-segura')
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  expect(await screen.findByText('Crea tu PIN de 4 dígitos')).toBeInTheDocument()
  await press('1234')
  await screen.findByText('Repite tu PIN')
  await press('1234')
  expect(await screen.findByText('secreto')).toBeInTheDocument()
  expect(await verifyPin('1234', saved[0])).toBe(true)
})

test('sin cuenta no ofrece recuperar el PIN', async () => {
  render(<PinGate stored={await hashPin('4821')} onCreate={() => {}}><p>secreto</p></PinGate>)
  expect(screen.queryByRole('button', { name: 'Olvidé mi PIN' })).toBeNull()
})
