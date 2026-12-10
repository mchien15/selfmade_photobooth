import { describe, expect, it } from 'vitest'
import { pickTheme, THEMES } from './theme'

describe('pickTheme', () => {
  it('?theme forces a known theme', () => {
    expect(pickTheme('?theme=pine', () => 0)).toBe('pine')
  })

  it('a saved choice beats random, ?theme beats saved', () => {
    expect(pickTheme('', () => 0, 'pine')).toBe('pine')
    expect(pickTheme('?theme=paper', () => 0, 'pine')).toBe('paper')
  })

  it.each([0, 0.34, 0.67, 0.999])('random result is one of the three (r=%s)', (r) => {
    expect(THEMES).toContain(pickTheme('', () => r))
    expect(THEMES).toContain(pickTheme('?theme=nope', () => r))
  })

  it('every theme can come up', () => {
    expect(new Set([0, 0.4, 0.9].map((r) => pickTheme('', () => r)))).toEqual(new Set(THEMES))
  })
})
