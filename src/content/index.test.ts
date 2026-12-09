import { describe, expect, it } from 'vitest'
import { buildPacks, contentPacks } from './index'

const info = (id: string) => ({ default: { id, name: id } })
const backdrop = (id: string) => ({ default: { id, name: id, paint: () => {} } })

describe('content packs', () => {
  it('content packs discover files by folder', () => {
    const packs = buildPacks({
      packInfo: { './base/pack.ts': info('base'), './noel/pack.ts': { default: { id: 'noel', name: 'Noel', season: 'noel' as const } } },
      backdrops: {
        './noel/backdrops/02-b.ts': backdrop('b'),
        './noel/backdrops/01-a.ts': backdrop('a'),
        './base/backdrops/01-x.ts': backdrop('x'),
      },
      frameJson: {},
      framePaint: {},
      frameBackground: {},
    })
    expect(packs.map((p) => p.id)).toEqual(['base', 'noel'])
    expect(packs[1].backdrops.map((b) => b.id)).toEqual(['a', 'b'])
    expect(packs[0].backdrops.map((b) => b.id)).toEqual(['x'])
    expect(packs[1].frames).toEqual([])
  })

  it('pack with no files has empty lists', () => {
    const [pack] = buildPacks({ packInfo: { './empty/pack.ts': info('empty') }, backdrops: {}, frameJson: {}, framePaint: {}, frameBackground: {} })
    expect(pack.backdrops).toEqual([])
    expect(pack.frames).toEqual([])
  })

  it('skips modules without default export and invalid frames', () => {
    const [pack] = buildPacks({
      packInfo: { './base/pack.ts': info('base') },
      backdrops: { './base/backdrops/01-a.ts': backdrop('a'), './base/backdrops/02-broken.ts': {} as never },
      frameJson: { './base/frames/01-bad/frame.json': { default: null } as never },
      framePaint: {},
      frameBackground: {},
    })
    expect(pack.backdrops.map((b) => b.id)).toEqual(['a'])
    expect(pack.frames).toEqual([])
  })

  it('real packs: base has sample content, noel season set', () => {
    const [base, noel] = contentPacks()
    expect(base.backdrops.length).toBeGreaterThan(0)
    expect(base.frames.length).toBeGreaterThan(0)
    expect(noel.season).toBe('noel')
  })
})
