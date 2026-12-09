import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../styles/contrast'

const css = readFileSync(new URL('./noel-theme.css', import.meta.url), 'utf8')
const noel = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? expect.unreachable(`missing --${name}`)

describe('noel theme', () => {
  it('noel accent keeps text contrast', () => {
    expect(noel('accent').toLowerCase()).toBe('#6b1a1e')
    expect(contrastRatio(noel('accent-text'), noel('accent'))).toBeGreaterThanOrEqual(4.5)
  })
})
