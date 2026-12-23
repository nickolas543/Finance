import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast, Toasts } from './toast'

test('confirma lo que se hizo y permite deshacerlo una sola vez', async () => {
  const undo = vi.fn()
  render(<Toasts />)
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
  act(() => toast('Eliminaste luz', undo))
  expect(screen.getByRole('status')).toHaveTextContent('Eliminaste luz')
  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(undo).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
})
