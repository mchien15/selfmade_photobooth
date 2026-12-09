import { useEffect, useMemo, useRef, useState } from 'react'
import { type BackdropDef, type CapturedShot, type LoadedFrame, type SeasonPack } from '../contracts'
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { shotCount } from '../frames/frames'
import { SeasonDecor } from '../season/season-decor'
import { createDefaultSettings } from '../session/capture-session'
import { Sparkle } from '../ui/sparkle'
import { WaxSeal } from '../ui/wax-seal'
import { useSheet } from '../ui/use-sheet'
import { brightBackdrops, pickSample } from './sample-strip'

const BACKDROP_SIZE = { width: 640, height: 480 }
/** Long edge of the sample in device pixels: about 2x the largest size it is shown at. */
const SAMPLE_LONG_EDGE = 1400

async function meanLuminance(backdrop: BackdropDef): Promise<number> {
  const canvas = (await paintBackdrop(backdrop, { width: 16, height: 12 }))!
  const d = canvas.getContext('2d')!.getImageData(0, 0, 16, 12).data
  let sum = 0
  for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
  return sum / (d.length / 4) / 255
}

/** One backdrop picture per shot, no person: the strip reads as a frame waiting for you. */
async function backdropShots(pack: SeasonPack, frame: LoadedFrame): Promise<CapturedShot[]> {
  // Some backdrops (night scenes) render almost black at slot size and would read as missing photos.
  const luminance = await Promise.all(pack.backdrops.map((b) => meanLuminance(b)))
  const backdrops = brightBackdrops(pack.backdrops, luminance)
  const shots = await Promise.all(
    Array.from({ length: shotCount(frame) }, async (_, shotIndex) => {
      const canvas = await paintBackdrop(backdrops[shotIndex % backdrops.length], BACKDROP_SIZE)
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
    <div className="relative rotate-[2.5deg]">
      <div
        role="img"
        aria-label="Dải ảnh mẫu"
        style={{ aspectRatio: frame.width / frame.height }}
        className="h-[calc(48dvh-2rem)] bg-bg shadow-[0_8px_24px_-8px_rgb(59_42_38/0.35)] lg:h-[min(70dvh,600px)]"
      >
        {shots && <Sheet frame={frame} shots={shots} />}
      </div>
      {/* Washi tape holding the print. */}
      <span aria-hidden="true" className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-6 bg-rose-ring/30 shadow-sm" />
    </div>
  )
}

export function StartScreen({ packs, onStart }: { packs: SeasonPack[]; onStart: () => void }) {
  const inSeason = document.documentElement.dataset.season === 'noel'
  return (
    <main className={`relative mx-auto grid min-h-dvh max-w-[1120px] content-start items-center gap-6 overflow-hidden px-6 pb-6 text-text lg:h-dvh lg:grid-cols-[26rem_auto] lg:grid-rows-[4rem_1fr] lg:justify-center lg:gap-x-16 lg:gap-y-0 ${inSeason ? '' : 'pt-6 lg:pt-0'}`}>
      <SeasonDecor place="start" />
      {inSeason && (
        <header className="flex h-12 items-center lg:h-16 lg:col-span-2 lg:row-start-1">
          <p className="flex items-center gap-2 font-display text-xl font-semibold"><WaxSeal className="size-7 drop-shadow-sm" />mai’s corner</p>
        </header>
      )}
      <div className="relative flex justify-center rounded-[32px] border border-line bg-surface p-4 lg:order-2 lg:row-start-2 lg:p-8">
        <SampleStrip packs={packs} />
        <Sparkle className="left-5 top-5 size-5 lg:left-8 lg:top-10 lg:size-6" />
        <Sparkle className="bottom-6 right-6 size-4 lg:bottom-10 lg:right-10 lg:size-5" />
      </div>
      <div className="relative lg:order-1 lg:row-start-2">
        <Sparkle className="-top-4 right-0 size-4 max-lg:hidden" />
        <h1 className={inSeason ? 'font-script text-6xl leading-[1.1] text-balance lg:text-8xl' : 'font-display text-5xl font-semibold leading-[1.05] tracking-[-0.01em] text-balance lg:text-7xl'}>{inSeason ? 'Merry Christmas' : 'mai’s corner'}</h1>
        <button
          type="button"
          onClick={onStart}
          className="mt-6 rounded-full bg-accent px-10 py-4 text-lg font-semibold text-accent-text hover:bg-text/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          Bắt đầu chụp
        </button>
      </div>
    </main>
  )
}
