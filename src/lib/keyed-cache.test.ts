import { expect, it, vi } from 'vitest'
import { keyedCache } from './keyed-cache'

it('makes each key once and forgets failures', async () => {
  const get = keyedCache<number>()
  const make = vi.fn(async () => 1)
  await Promise.all([get('a', make), get('a', make)])
  expect(make).toHaveBeenCalledTimes(1)

  const fail = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(2)
  await expect(get('b', fail)).rejects.toThrow('x')
  expect(await get('b', fail)).toBe(2)
})
