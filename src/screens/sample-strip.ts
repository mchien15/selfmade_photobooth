import type { LoadedFrame, SeasonPack } from '../contracts'

/** The frame the start screen shows: first frame of the first pack, the same one the session starts on. Packs come ordered by season. */
export function pickSample(packs: SeasonPack[]): { pack: SeasonPack; frame: LoadedFrame } {
  const pack = packs.find((p) => p.frames.length > 0)!
  return { pack, frame: pack.frames[0] }
}

/** Backdrops bright enough to read as a photo. Too few left (under 3): keep them all. */
export function brightBackdrops<T>(items: T[], luminance: number[], min = 0.2): T[] {
  const bright = items.filter((_, i) => luminance[i] >= min)
  return bright.length >= 3 ? bright : items
}
