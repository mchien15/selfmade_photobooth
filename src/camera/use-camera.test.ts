import { afterEach, describe, expect, it, vi } from 'vitest'
import { openStream } from './use-camera'

const fakeStream = (log: string[], name: string) =>
  ({ getTracks: () => [{ stop: () => log.push(`stop ${name}`) }] }) as unknown as MediaStream

afterEach(() => vi.unstubAllGlobals())

describe('openStream', () => {
  it('stops old tracks before getUserMedia', async () => {
    const log: string[] = []
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: async () => (log.push('getUserMedia'), fakeStream(log, 'new')) },
    })
    await openStream(fakeStream(log, 'old'), { deviceId: { exact: 'b' } })
    expect(log).toEqual(['stop old', 'getUserMedia'])
  })

  it('retries with video:true on overconstrained', async () => {
    const calls: unknown[] = []
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: async (c: MediaStreamConstraints) => {
          calls.push(c.video)
          if (calls.length === 1) throw new DOMException('x', 'OverconstrainedError')
          return fakeStream([], 'new')
        },
      },
    })
    await openStream(null, { facingMode: 'user' })
    expect(calls).toEqual([{ facingMode: 'user' }, true])
  })
})
