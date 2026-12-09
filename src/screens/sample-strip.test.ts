import { describe, expect, it } from 'vitest'
import { contentPacks } from '../content'
import { activeSeason, orderPacks } from '../season/season'
import { brightBackdrops, pickSample } from './sample-strip'

describe('start screen sample strip', () => {
  it.each([
    ['?season=noel', 'noel'],
    ['?season=none', 'base'],
  ])('uses the first frame of the leading pack: %s', (search, packId) => {
    const packs = orderPacks(contentPacks(), activeSeason(new Date(), search))
    const { pack, frame } = pickSample(packs)
    expect(pack.id).toBe(packId)
    expect(frame).toBe(packs.flatMap((p) => p.frames)[0])
    // The date field is what shows today's date on the sample.
    expect(frame.texts.some((t) => t.content.includes('{date}'))).toBe(true)
    expect(pack.backdrops.length).toBeGreaterThan(0)
  })

  // Sample and capture session both start on this frame (App builds the session from the same first frame).
  it('noel sample and session start on the cream strip', () => {
    const packs = orderPacks(contentPacks(), 'noel')
    expect(pickSample(packs).frame.id).toBe('cream-strip')
  })

  it.each([
    ['drops near-black backdrops', ['a', 'b', 'c', 'd'], [0.5, 0.05, 0.4, 0.3], ['a', 'c', 'd']],
    ['keeps all when under 3 are bright', ['a', 'b', 'c', 'd'], [0.5, 0.05, 0.1, 0.3], ['a', 'b', 'c', 'd']],
  ])('%s', (_, items, luminance, expected) => {
    expect(brightBackdrops(items, luminance)).toEqual(expected)
  })
})
