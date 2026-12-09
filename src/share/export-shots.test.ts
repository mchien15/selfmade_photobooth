import { expect, it } from 'vitest'
import type { CapturedShot, FrameDef } from '../contracts'
import { shotExportSize } from './export-shots'

const frame = { slots: [{ x: 0, y: 0, width: 300, height: 400 }] } as FrameDef // 3:4 now
const shot = (slotAspect?: number) => ({ shotIndex: 0, slotAspect }) as CapturedShot

it('exports a photo at the aspect of the slot it was taken in', () => {
  expect(shotExportSize(shot(4 / 3), frame)).toEqual({ width: 1600, height: 1200 })
  expect(shotExportSize(shot(), frame)).toEqual({ width: 1200, height: 1600 }) // no stored aspect: the current slot
})
