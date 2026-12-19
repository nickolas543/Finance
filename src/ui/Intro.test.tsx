import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Intro } from './Intro'
import { setIntro } from './introSetting'

const overlay = () => screen.queryByRole('button', { name: 'Saltar presentación' })

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  vi.stubGlobal('fetch', async () => new Response('video'))
  URL.createObjectURL = () => 'blob:x'
  URL.revokeObjectURL = () => {}
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('se va sola al terminar y no se repite en la misma sesión', async () => {
  const { container, unmount } = render(<Intro />)
  const v = container.querySelector('video')!
  await waitFor(() => expect(v.src).toBe('blob:x'))
  fireEvent.ended(v)
  await waitFor(() => expect(overlay()).toBeNull())
  unmount()
  render(<Intro />)
  expect(overlay()).toBeNull()
})

test('se salta con un toque', async () => {
  render(<Intro />)
  await userEvent.click(overlay()!)
  await waitFor(() => expect(overlay()).toBeNull())
})

test('si el video falla o no arranca, deja entrar a la app', async () => {
  vi.stubGlobal('fetch', async () => { throw new Error('sin archivo') })
  const first = render(<Intro />)
  await waitFor(() => expect(overlay()).toBeNull())
  first.unmount()
  sessionStorage.clear()
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  render(<Intro />)
  expect(overlay()).not.toBeNull()
  await waitFor(() => expect(overlay()).toBeNull(), { timeout: 3000 })
})

test('se ve aunque el sistema tenga las animaciones apagadas, y se apaga desde Ajustes', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const first = render(<Intro />)
  expect(overlay()).not.toBeNull()
  first.unmount()
  sessionStorage.clear()
  setIntro(false)
  render(<Intro />)
  expect(overlay()).toBeNull()
})
