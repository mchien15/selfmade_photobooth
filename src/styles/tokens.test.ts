import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from './contrast'

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')
const color = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? expect.unreachable(`missing --${name}`)

const ratio = (a: string, b: string) => contrastRatio(color(a), color(b))

// [foreground, background, minimum ratio]: 4.5 for text, 3 for borders and graphics.
const pairs: [string, string, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'screen-light', 4.5],
  ['muted', 'bg', 4.5],
  ['muted', 'surface', 4.5],
  ['text', 'rose', 4.5],
  ['muted', 'rose', 4.5],
  ['accent-text', 'accent', 4.5],
  ['rose-ring', 'bg', 3],
  ['rose-ring', 'surface', 3],
  ['rose-ring', 'rose', 3],
  ['gold', 'bg', 3],
  ['text', 'kraft', 4.5],
  ['on-kraft', 'kraft', 4.5],
]

describe('theme colors pass contrast check', () => {
  it.each(pairs)('%s on %s is at least %d:1', (fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min)
  })
})

// Noel themes recolour the accent (primary buttons, selected rings) on the cream cards.
const CARD = '#fbf7f1'
describe.each(['gift', 'paper', 'pine'])('%s theme accent', (theme) => {
  const block = css.match(new RegExp(`html\\[data-theme='${theme}'\\]\\s*{([^}]*)}`))?.[1] ?? expect.unreachable(`missing ${theme} block`)
  const token = (name: string) => block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? expect.unreachable(`missing --${name}`)
  it('button text and the card both contrast with the accent', () => {
    expect(contrastRatio(token('accent-text'), token('accent'))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(token('accent'), CARD)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(token('rose-ring'), CARD)).toBeGreaterThanOrEqual(3)
  })
})
