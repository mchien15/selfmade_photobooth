import type { BackdropDef, FrameDef, FramePainter, LoadedFrame, SeasonPack } from '../contracts'
import { loadFrame } from '../frames/frames'

type PackInfo = Pick<SeasonPack, 'id' | 'name' | 'season'>
type Mod<T> = { default: T }

export interface RawContent {
  packInfo: Record<string, Mod<PackInfo>>
  backdrops: Record<string, Mod<BackdropDef>>
  frameJson: Record<string, Mod<FrameDef>>
  framePaint: Record<string, Mod<FramePainter> & { images?: Record<string, string> }>
  frameBackground: Record<string, string>
}

const dirOf = (path: string) => path.slice(0, path.lastIndexOf('/'))
const packDirOf = (path: string) => path.split('/')[1]
const byPath = ([a]: [string, unknown], [b]: [string, unknown]) => (a < b ? -1 : a > b ? 1 : 0)

function hasDefault<T>(entry: [string, Mod<T>]): boolean {
  const ok = entry[1]?.default !== undefined
  if (!ok) console.error(`content: ${entry[0]} has no default export, skipped`)
  return ok
}

/** Group discovered files into packs. Order is by file path, so `01-...`, `02-...` prefixes decide. */
export function buildPacks(raw: RawContent): SeasonPack[] {
  return Object.entries(raw.packInfo)
    .sort(byPath)
    .map(([path, { default: info }]) => {
      const dir = packDirOf(path)
      const inPack = <T>(files: Record<string, T>) =>
        Object.entries(files).filter(([p]) => packDirOf(p) === dir).sort(byPath)
      return {
        ...info,
        backdrops: inPack(raw.backdrops).filter(hasDefault).map(([, m]) => m.default),
        frames: inPack(raw.frameJson)
          .filter(hasDefault)
          .map(([p, m]) => {
            const frameDir = dirOf(p)
            const paint = raw.framePaint[`${frameDir}/paint.ts`]
            const background = raw.frameBackground[`${frameDir}/background.png`]
            return loadFrame({ json: m.default, painter: paint?.default, backgroundUrl: background, images: paint?.images })
          })
          .filter((f): f is LoadedFrame => f !== null),
      }
    })
}

export const contentPacks = (): SeasonPack[] =>
  buildPacks({
    packInfo: import.meta.glob('./*/pack.ts', { eager: true }),
    backdrops: import.meta.glob(['./*/backdrops/*.ts', '!./*/backdrops/*.test.ts'], { eager: true }),
    frameJson: import.meta.glob('./*/frames/*/frame.json', { eager: true }),
    framePaint: import.meta.glob('./*/frames/*/paint.ts', { eager: true }),
    frameBackground: import.meta.glob('./*/frames/*/background.png', { eager: true, query: '?url', import: 'default' }),
  })
