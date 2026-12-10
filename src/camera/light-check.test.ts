import { describe, expect, it } from 'vitest'
import { decideLightHint, holdHint, lightHintText } from './light-check'

describe('decideLightHint', () => {
  it.each([
    ['dark person, no backdrop', { person: 0.15, background: null }, 'dark'],
    ['dark person, dark background', { person: 0.15, background: 0.18 }, 'dark'],
    ['bright window behind', { person: 0.4, background: 0.85 }, 'backlit'],
    ['dark person, bright window', { person: 0.15, background: 0.8 }, 'backlit'],
    ['well lit', { person: 0.5, background: 0.55 }, null],
    ['well lit, no backdrop', { person: 0.5, background: null }, null],
    ['bright room both sides', { person: 0.7, background: 0.95 }, null],
  ])('%s', (_name, stats, hint) => {
    expect(decideLightHint(stats)).toBe(hint)
  })
})

describe('holdHint', () => {
  it('shows a hint after 1 s and hides it when the condition clears', () => {
    let s = holdHint(undefined, 'dark', 0)
    expect(s.shown).toBeNull()
    s = holdHint(s, 'dark', 900)
    expect(s.shown).toBeNull()
    s = holdHint(s, 'dark', 1000)
    expect(s.shown).toBe('dark')
    s = holdHint(s, null, 1250)
    expect(s.shown).toBeNull()
    s = holdHint(s, 'backlit', 1500)
    expect(s.shown).toBeNull() // new condition restarts the 1 s
  })
})

describe('lightHintText', () => {
  it('only suggests the flash when it is off', () => {
    expect(lightHintText('dark', false)).toContain('bật đèn flash')
    expect(lightHintText('dark', true)).not.toContain('flash')
    expect(lightHintText('backlit', true)).toContain('sau lưng')
  })
})
