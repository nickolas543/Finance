import { hashPin, verifyPin } from './pin'

test('PIN correcto e incorrecto', async () => {
  const s = await hashPin('4821')
  expect(s.hash).not.toContain('4821')
  expect(await verifyPin('4821', s)).toBe(true)
  expect(await verifyPin('0000', s)).toBe(false)
})

test('sal distinta da hash distinto', async () => {
  expect((await hashPin('4821')).hash).not.toBe((await hashPin('4821')).hash)
})
