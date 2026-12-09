import { afterEach, describe, expect, it, vi } from 'vitest'
import { APP_FONT_FAMILIES, loadAppFonts } from './fonts'

const NOEL_FONTS = ['Festive', 'Great Vibes', 'Yeseva One', 'Italianno']
const SAMPLE = 'Merry Christmas ỗữặ'

function ink(font: string, text: string): string {
  const c = document.createElement('canvas')
  c.width = 400
  c.height = 140
  const ctx = c.getContext('2d')!
  ctx.font = font
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 10, 70)
  return c.toDataURL()
}

describe('noel fonts render vietnamese marks', () => {
  it('registers 7 families', () => {
    expect(APP_FONT_FAMILIES).toHaveLength(7)
    expect(APP_FONT_FAMILIES).toEqual(expect.arrayContaining(NOEL_FONTS))
  })

  it.each(NOEL_FONTS)('%s draws stacked diacritics itself, not a fallback', async (family) => {
    await loadAppFonts()
    expect(document.fonts.check(`64px "${family}"`, SAMPLE)).toBe(true)
    // Glyphs present in the font: output is identical whatever the fallback; missing glyphs would differ.
    expect(ink(`64px "${family}", serif`, 'ỗữặ')).toBe(ink(`64px "${family}", monospace`, 'ỗữặ'))
    // And the font is really applied.
    expect(ink(`64px "${family}", serif`, SAMPLE)).not.toBe(ink('64px serif', SAMPLE))
  })
})

describe('loadAppFonts', () => {
  afterEach(() => vi.restoreAllMocks())

  it('resolves when one font file fails to download', async () => {
    const real = document.fonts.load.bind(document.fonts)
    vi.spyOn(document.fonts, 'load').mockImplementation((font, text) =>
      font.includes('Fraunces') ? Promise.reject(new Error('NetworkError')) : real(font, text))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await expect(loadAppFonts()).resolves.toBeUndefined()
  })
})
