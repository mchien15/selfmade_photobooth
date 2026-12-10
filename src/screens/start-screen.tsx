import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type BackdropDef, type CapturedShot, type LoadedFrame, type SeasonPack } from '../contracts'
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { shotCount, slotAspect } from '../frames/frames'
import { coverCrop } from '../lib/crop'
import { ThemePicker } from '../season/theme-picker'
import { GreetingTitle } from '../season/greeting-title'
import { Scene } from '../season/scene'
import type { Theme } from '../season/theme'
import { createDefaultSettings } from '../session/capture-session'
import { Sparkle } from '../ui/sparkle'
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

const TEDDY_URLS = Object.values(import.meta.glob<string>('../season/assets/teddy-*.webp', { eager: true, query: '?url', import: 'default' }))

/** In season the sample shows teddy photos, cover-cropped to each slot. */
function teddyShots(frame: LoadedFrame): Promise<CapturedShot[]> {
  return Promise.all(
    Array.from({ length: shotCount(frame) }, async (_, shotIndex) => {
      const photo = await createImageBitmap(await (await fetch(TEDDY_URLS[shotIndex % TEDDY_URLS.length])).blob())
      const c = coverCrop(photo, slotAspect(frame, shotIndex))
      const image = await createImageBitmap(photo, c.x, c.y, c.width, c.height)
      photo.close()
      return { shotIndex, image, mirror: false, mask: null, particles: null }
    }),
  )
}

function Sheet({ frame, shots, onDrawn }: { frame: LoadedFrame; shots: CapturedShot[]; onDrawn?: (drawn: boolean) => void }) {
  const settings = useMemo(() => ({ ...createDefaultSettings(), frameId: frame.id, presetId: 'clear' as const, smoothing: 0, mirror: false }), [frame])
  const date = useMemo(() => new Date(), [])
  const { sheet } = useSheet({ frame, shots, settings, backdrop: null, date, longEdge: SAMPLE_LONG_EDGE })
  const host = useRef<HTMLDivElement>(null)
  // Layout effect: the strip is revealed in the same frame the picture lands, and hidden again when it unmounts (a theme switch remounts it).
  useLayoutEffect(() => {
    if (sheet.status === 'error') return onDrawn?.(true) // show the empty strip rather than hide it forever
    if (sheet.status !== 'ready') return
    host.current!.replaceChildren(sheet.canvas)
    onDrawn?.(true)
    return () => onDrawn?.(false)
  }, [sheet, onDrawn])
  return <div ref={host} className="size-full [&>canvas]:size-full" />
}

/** `onDrawn` fires once the picture is on the strip, so the scene can show it only then. */
export function SampleStrip({ pack, frame, noel, onDrawn }: { pack: SeasonPack; frame: LoadedFrame; noel: boolean; onDrawn?: (drawn: boolean) => void }) {
  const [shots, setShots] = useState<CapturedShot[]>()
  useEffect(() => {
    let cancelled = false
    let made: CapturedShot[] = []
    ;(noel ? teddyShots(frame) : backdropShots(pack, frame)).then((s) => {
      made = s
      if (cancelled) s.forEach((x) => x.image.close())
      else setShots(s)
    }).catch((e) => {
      console.error('sample strip failed', e)
      onDrawn?.(true) // show the empty strip rather than hide it forever
    })
    return () => {
      cancelled = true
      made.forEach((x) => x.image.close())
    }
  }, [pack, frame, noel, onDrawn])
  const art = (
    <div
      role="img"
      aria-label="Dải ảnh mẫu"
      style={{ aspectRatio: frame.width / frame.height }}
      className={noel ? 'strip-art' : 'h-[calc(48dvh-2rem)] bg-bg shadow-[0_8px_24px_-8px_rgb(59_42_38/0.35)] lg:h-[min(70dvh,600px)]'}
    >
      {shots && <Sheet frame={frame} shots={shots} onDrawn={onDrawn} />}
    </div>
  )
  if (noel) return art
  return (
    <div className="relative rotate-[2.5deg]">
      {art}
      {/* Washi tape holding the print. */}
      <span aria-hidden="true" className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-6 bg-rose-ring/30 shadow-sm" />
    </div>
  )
}

/** Greeting and button of the Noel start screen; small caps lines bracket the script title. */
function Greeting({ theme, drawn, onStart }: { theme: Theme; drawn: boolean; onStart: () => void }) {
  return (
    <>
      <GreetingTitle theme={theme} />
      <p className="scene-rule">&amp; a happy new year</p>
      <button type="button" onClick={onStart} className="scene-cta">Bắt đầu chụp</button>
      {/* Above the greeting on phones (the empty band under the strip), under the button on laptops (out of the flow, so the lockup does not move). */}
      <ThemePicker hint={drawn} className="max-lg:order-first max-lg:mb-[2.2dvh] lg:absolute lg:left-1/2 lg:top-[calc(100%+2dvh)] lg:-translate-x-1/2" />
    </>
  )
}

export function StartScreen({ packs, theme, onStart }: { packs: SeasonPack[]; theme: Theme | null; onStart: () => void }) {
  const { pack, frame } = useMemo(() => pickSample(packs), [packs])
  const [drawn, setDrawn] = useState(false)
  if (theme) {
    return (
      <Scene theme={theme} aspect={frame.width / frame.height} tail fullPicker ready={drawn} strip={<SampleStrip pack={pack} frame={frame} noel onDrawn={setDrawn} />}>
        <Greeting theme={theme} drawn={drawn} onStart={onStart} />
      </Scene>
    )
  }
  return (
    <main className="relative mx-auto grid min-h-dvh max-w-[1120px] content-start items-center gap-6 overflow-hidden px-6 pb-6 pt-6 text-text lg:h-dvh lg:grid-cols-[26rem_auto] lg:grid-rows-[4rem_1fr] lg:justify-center lg:gap-x-16 lg:gap-y-0 lg:pt-0">
      <div className="relative flex justify-center rounded-[32px] border border-line bg-surface p-4 lg:order-2 lg:row-start-2 lg:p-8">
        <SampleStrip pack={pack} frame={frame} noel={false} />
        <Sparkle className="left-5 top-5 size-5 lg:left-8 lg:top-10 lg:size-6" />
        <Sparkle className="bottom-6 right-6 size-4 lg:bottom-10 lg:right-10 lg:size-5" />
      </div>
      <div className="relative lg:order-1 lg:row-start-2">
        <Sparkle className="-top-4 right-0 size-4 max-lg:hidden" />
        <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-[-0.01em] text-balance lg:text-7xl">mai’s corner</h1>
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
