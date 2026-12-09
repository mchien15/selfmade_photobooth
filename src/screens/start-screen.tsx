import { useEffect, useMemo, useRef, useState } from 'react'
import { type CapturedShot, type LoadedFrame, type SeasonPack } from '../contracts'
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { shotCount } from '../frames/frames'
import { SeasonDecor } from '../season/season-decor'
import { createDefaultSettings } from '../session/capture-session'
import { useSheet } from '../ui/use-sheet'
import { pickSample } from './sample-strip'

const BACKDROP_SIZE = { width: 640, height: 480 }
/** Long edge of the sample in device pixels: about 2x the largest size it is shown at. */
const SAMPLE_LONG_EDGE = 1400

/** One backdrop picture per shot, no person: the strip reads as a frame waiting for you. */
async function backdropShots(pack: SeasonPack, frame: LoadedFrame): Promise<CapturedShot[]> {
  const shots = await Promise.all(
    Array.from({ length: shotCount(frame) }, async (_, shotIndex) => {
      const canvas = await paintBackdrop(pack.backdrops[shotIndex % pack.backdrops.length], BACKDROP_SIZE)
      return { shotIndex, image: await createImageBitmap(canvas!), mirror: false, mask: null, particles: null }
    }),
  )
  return shots
}

function Sheet({ frame, shots }: { frame: LoadedFrame; shots: CapturedShot[] }) {
  const settings = useMemo(() => ({ ...createDefaultSettings(), frameId: frame.id, presetId: 'clear' as const, smoothing: 0, mirror: false }), [frame])
  const date = useMemo(() => new Date(), [])
  const { sheet } = useSheet({ frame, shots, settings, backdrop: null, date, longEdge: SAMPLE_LONG_EDGE })
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (sheet.status === 'ready') host.current!.replaceChildren(sheet.canvas)
  }, [sheet])
  return <div ref={host} className="size-full [&>canvas]:size-full" />
}

function SampleStrip({ packs }: { packs: SeasonPack[] }) {
  const { pack, frame } = useMemo(() => pickSample(packs), [packs])
  const [shots, setShots] = useState<CapturedShot[]>()
  useEffect(() => {
    let cancelled = false
    let made: CapturedShot[] = []
    backdropShots(pack, frame).then((s) => {
      made = s
      if (cancelled) s.forEach((x) => x.image.close())
      else setShots(s)
    })
    return () => {
      cancelled = true
      made.forEach((x) => x.image.close())
    }
  }, [pack, frame])
  return (
    <div
      role="img"
      aria-label="Dải ảnh mẫu"
      style={{ aspectRatio: frame.width / frame.height }}
      className="h-[34dvh] overflow-hidden rounded-2xl bg-bg shadow-md lg:h-[min(76dvh,640px)]"
    >
      {shots && <Sheet frame={frame} shots={shots} />}
    </div>
  )
}

export function StartScreen({ packs, onStart }: { packs: SeasonPack[]; onStart: () => void }) {
  const inSeason = document.documentElement.dataset.season === 'noel'
  return (
    <main className="relative mx-auto grid min-h-dvh max-w-6xl items-center gap-6 overflow-hidden px-6 py-6 text-text lg:h-dvh lg:grid-cols-[1fr_auto] lg:gap-16">
      <SeasonDecor place="start" />
      <div className="flex justify-center rounded-[32px] bg-surface p-4 lg:order-2 lg:p-8">
        <SampleStrip packs={packs} />
      </div>
      <div className="lg:order-1">
        {inSeason && <p className="mb-4 text-lg font-semibold">Photobooth</p>}
        <h1 className="font-display text-5xl font-bold leading-[1.05] text-balance lg:text-7xl">{inSeason ? 'Merry Christmas' : 'Photobooth'}</h1>
        <p className="mt-4 max-w-md text-lg text-muted">Chọn khung, đếm ngược, lưu về máy. Ảnh chỉ nằm trên máy của bạn.</p>
        <button
          type="button"
          onClick={onStart}
          className="mt-6 rounded-full bg-accent px-10 py-4 text-lg font-semibold text-accent-text hover:bg-text/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          Bắt đầu chụp
        </button>
        <p className="mt-3 text-sm text-muted">Trình duyệt chỉ xin quyền dùng camera sau khi bạn bấm nút.</p>
      </div>
    </main>
  )
}
