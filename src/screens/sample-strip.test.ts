import { describe, expect, it } from 'vitest'
import { contentPacks } from '../content'
import { activeSeason, orderPacks } from '../season/season'
import { pickSample } from './sample-strip'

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
})
