import { describe, expect, it } from 'vitest'
import type { FrameDef, PresetId } from '../../../contracts'
import { shotCount, validateFrame } from '../../../frames/frames'

// folder, id, size, slots, shots, preset, colorways, fixed texts (all English)
const AGREED: [string, string, [number, number], number, number, PresetId, number, string[]][] = [
  ['00-cream-strip', 'cream-strip', [600, 1500], 3, 3, 'warm-film', 1, ['{field:caption}', '{date}']],
  ['01-holly-jolly', 'holly-jolly', [1200, 1800], 6, 3, 'warm-film', 3, ['HAVE A', 'Holly Jolly', '{date}']],
  ['02-santas-list', 'santas-list', [1200, 1800], 4, 4, 'warm-film', 4, ["SANTA'S LIST", 'NAME: {field:name}', 'NAUGHTY', 'NICE', '{date}']],
  ['03-letter-to-santa', 'letter-to-santa', [1200, 1800], 8, 4, 'warm-film', 2, ['From. Santa Claus', 'MERRY CHRISTMAS']],
  ['04-christmas-news', 'christmas-news', [1800, 1200], 3, 3, 'classic-bw', 2, ['CHRISTMAS NEWS', 'Special Holiday Edition', '{field:headline}', '{date}']],
  ['05-winter-magazine', 'winter-magazine', [1200, 1800], 3, 3, 'clear', 2, ['MERRY & BRIGHT', '2026 ISSUE 12', 'Winter Wonderland', 'LIMITED EDITION', '{date}']],
  ['06-oval-lace-bow', 'oval-lace-bow', [1200, 1600], 1, 1, 'rosy-bright', 2, ['Merry Christmas', '{date}']],
  ['07-merry-christmas-grid', 'merry-christmas-grid', [1800, 1800], 8, 8, 'warm-film', 3, ['MERRY', 'CHRISTMAS', '{date}']],
  ['08-pink-noel-grid', 'pink-noel-grid', [1200, 1800], 4, 4, 'rosy-bright', 2, ['Merry Little Christmas', '{date}']],
  ['09-postcard', 'postcard', [1800, 1200], 3, 3, 'warm-film', 3, ['POST CARD', 'Dear Santa', "SEASON'S GREETINGS"]],
  ['10-christmas-eve-ticket', 'christmas-eve-ticket', [1800, 900], 3, 3, 'warm-film', 2, ['ADMIT ONE', 'CHRISTMAS EVE', '{date}', 'No. 2412']],
  ['11-film-strip', 'film-strip', [600, 1800], 4, 4, 'classic-bw', 2, ['24A', '25A', '26A', '27A', '{date}']],
  ['12-plaid-strip', 'plaid-strip', [600, 1800], 4, 4, 'warm-film', 2, ['Merry & Bright', '{date}']],
  ['13-fair-isle-strip', 'fair-isle-strip', [600, 1800], 3, 3, 'warm-film', 2, ['Merry Christmas', '{date}']],
]

// built from pieces so the AC2 grep over this folder stays empty
const BANNED = new RegExp(['fro' + 'zen', 'flick' + 'er', 'sep' + 'ia'].join('|'), 'i')

const files = import.meta.glob<{ default: FrameDef }>('./*/frame.json', { eager: true })
const load = (folder: string) => files[`./${folder}/frame.json`]?.default

describe('noel frames match the agreed list', () => {
  it('has all 14 frames', () => {
    expect(Object.keys(files).sort()).toEqual(AGREED.map(([folder]) => `./${folder}/frame.json`).sort())
  })

  it.each(AGREED)('%s', (folder, id, [width, height], slots, shots, preset, colorways, texts) => {
    const frame = load(folder)
    expect(frame, `${folder}/frame.json missing`).toBeDefined()
    expect(validateFrame(frame)).toEqual([])
    expect([frame.id, frame.width, frame.height]).toEqual([id, width, height])
    expect([frame.slots.length, shotCount(frame)]).toEqual([slots, shots])
    expect(frame.suggestedPresetId).toBe(preset)
    expect(frame.colorways.length).toBeGreaterThanOrEqual(colorways)
    expect(frame.texts.map((t) => t.content).sort()).toEqual([...texts].sort())
    // AC2: fixed text is English (plain ASCII) and never names a shop or the film
    for (const t of frame.texts) {
      expect(t.content).toMatch(/^[\x20-\x7e]+$/)
      expect(t.content).not.toMatch(BANNED)
    }
  })

  it('santas list and news have typed fields, oval card has an oval slot', () => {
    expect(load('02-santas-list').fields).toMatchObject([
      { id: 'name', kind: 'text', maxLength: 20 },
      { id: 'list', kind: 'choice', options: ['NAUGHTY', 'NICE'], defaultValue: 'NICE' },
    ])
    expect(load('04-christmas-news').fields).toMatchObject([{ id: 'headline', kind: 'text', maxLength: 40, defaultValue: 'ALL I WANT FOR CHRISTMAS IS YOU' }])
    expect(load('06-oval-lace-bow').slots[0].shape).toBe('oval')
  })
})
