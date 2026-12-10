import { afterEach, describe, expect, it, vi } from 'vitest'
import { idealSize, openCurrent, openStream } from './use-camera'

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

describe('openCurrent', () => {
  it('stops new tracks when stop() ran during getUserMedia', async () => {
    const log: string[] = []
    const gen = { current: 0 }
    let release: () => void = () => {}
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: () => new Promise((r) => (release = () => r(fakeStream(log, 'late')))) },
    })
    const pending = openCurrent(gen, null, { facingMode: 'user' })
    gen.current++ // stop() or unmount
    release()
    expect(await pending).toBeNull()
    expect(log).toEqual(['stop late'])
  })
})

describe('idealSize', () => {
  it.each([
    ['iPhone', { os: 'ios', isTouch: true }, { width: { ideal: 1920 }, height: { ideal: 1440 } }],
    ['iPad with desktop UA', { os: 'macos', isTouch: true }, { width: { ideal: 1920 }, height: { ideal: 1440 } }],
    ['Mac', { os: 'macos', isTouch: false }, { width: { ideal: 1920 }, height: { ideal: 1080 } }],
    ['Windows', { os: 'windows', isTouch: false }, { width: { ideal: 1920 }, height: { ideal: 1080 } }],
  ] as const)('asks for 4:3 only on iPhone and iPad: %s', (_name, env, size) => {
    expect(idealSize(env)).toEqual(size)
  })
})
