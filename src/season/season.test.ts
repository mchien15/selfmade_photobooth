import { describe, expect, it } from 'vitest'
import type { SeasonPack } from '../contracts'
import { activeSeason, orderPacks } from './season'

describe('season', () => {
  it.each([
    ['2026-11-30T23:59:00', '', null],
    ['2026-12-01T00:00:00', '', 'noel'],
    ['2027-01-06T23:59:00', '', 'noel'],
    ['2027-01-07T00:00:00', '', null],
    ['2026-07-15T12:00:00', '?season=noel', 'noel'],
    ['2026-12-24T12:00:00', '?season=none', null],
    ['2026-12-24T12:00:00', '?season=tet', 'noel'],
  ])('turns on from december first to january sixth: %s %s', (when, search, expected) => {
    expect(activeSeason(new Date(when), search)).toBe(expected)
  })

  it('noel pack listed first in season', () => {
    const pack = (id: string, season?: 'noel') => ({ id, name: id, season, backdrops: [], frames: [] }) as SeasonPack
    const packs = [pack('base'), pack('noel', 'noel'), pack('other')]
    expect(orderPacks(packs, 'noel').map((p) => p.id)).toEqual(['noel', 'base', 'other'])
    expect(orderPacks(packs, null).map((p) => p.id)).toEqual(['base', 'other', 'noel'])
  })
})
