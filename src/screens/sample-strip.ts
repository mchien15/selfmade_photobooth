import type { LoadedFrame, SeasonPack } from '../contracts'

/** The frame the start screen shows: first frame of the first pack, the same one the session starts on. Packs come ordered by season. */
export function pickSample(packs: SeasonPack[]): { pack: SeasonPack; frame: LoadedFrame } {
  const pack = packs.find((p) => p.frames.length > 0)!
  return { pack, frame: pack.frames[0] }
}
