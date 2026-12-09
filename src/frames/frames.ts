import type { FrameDef, FramePainter, LoadedFrame } from '../contracts'
import { APP_FONT_FAMILIES } from '../content/fonts'

export type { LoadedFrame } from '../contracts'

export interface FrameParts {
  json: FrameDef
  painter?: FramePainter
  backgroundUrl?: string
  images?: Record<string, string>
}

const FIELD_REF = /\{field:([^}]+)\}/g

/** Reasons the frame is unusable, each starting with the frame id. Empty = valid. */
export function validateFrame(frame: FrameDef): string[] {
  const errors: string[] = []
  const fail = (reason: string) => errors.push(`${frame.id}: ${reason}`)
  if (!frame.slots?.length) {
    fail('no slots')
    return errors
  }
  frame.slots.forEach((s, i) => {
    if (s.x < 0 || s.y < 0 || s.x + s.width > frame.width || s.y + s.height > frame.height) fail(`slot ${i} outside the frame`)
  })
  const indexes = [...new Set(frame.slots.map((s, i) => s.shotIndex ?? i))].sort((a, b) => a - b)
  if (indexes.some((v, i) => v !== i)) fail(`shotIndex values must run 0..n-1 without gaps, got ${indexes.join(',')}`)
  const fieldIds = new Set(frame.fields?.map((f) => f.id))
  frame.texts.forEach((t, i) => {
    if (frame.colorways.some((c) => !(t.colorKey in c.colors))) fail(`text ${i} colorKey "${t.colorKey}" missing in a colorway`)
    for (const [, id] of t.content.matchAll(FIELD_REF)) if (!fieldIds.has(id)) fail(`text ${i} uses field "${id}" which does not exist`)
    if (!APP_FONT_FAMILIES.includes(t.font)) fail(`text ${i} font "${t.font}" is not an app font`)
    const min = (t.small ? 8 : 12) * Math.max(frame.width / 390, frame.height / 650)
    if (t.size < min) fail(`text ${i} too small: ${t.size}px < ${min}px (set small: true for secondary text)`)
  })
  return errors
}

/** null = invalid frame; the reasons are logged. */
export function loadFrame({ json, painter, backgroundUrl, images }: FrameParts): LoadedFrame | null {
  if (!json || !Array.isArray(json.slots)) return null
  const errors = validateFrame(json)
  if (errors.length) {
    console.error(`frame rejected:\n${errors.join('\n')}`)
    return null
  }
  return { ...json, painter: painter ?? {}, backgroundUrl, imageUrls: images }
}

export const shotCount = (frame: FrameDef) => new Set(frame.slots.map((s, i) => s.shotIndex ?? i)).size

/** Width / height of the first slot showing `shotIndex`. */
export function slotAspect(frame: FrameDef, shotIndex: number): number {
  const slot = frame.slots.find((s, i) => (s.shotIndex ?? i) === shotIndex) ?? frame.slots[0]
  return slot.width / slot.height
}

/** Paper colour of a colorway: the frame's own `paper`, else the nearest background-like key. */
export function paperColor(frame: FrameDef, colorwayId: string): string {
  const { colors } = frame.colorways.find((c) => c.id === colorwayId) ?? frame.colorways[0]
  return colors.paper ?? colors.bg ?? colors.plaidBase ?? '#ffffff'
}
