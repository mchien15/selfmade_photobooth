import { useEffect, useRef } from 'react'
import './noel-theme.css'
import { drawBow } from '../content/motifs'
import type { ParticleSpec } from '../contracts'
import { createParticleField, SNOW_SPEC } from '../particles/particle-field'
import { StartDoodles } from './scenery'
import { SleighPass } from './sleigh-pass'

type Place = 'start' | 'preview' | 'shutter' | 'sleigh' | 'stage-snow'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Crisp crystal flakes on the white start screen: pale cool blue, the larger ones about 3:1 on white. */
const START_SNOW = { ...SNOW_SPEC, kind: 'crystal', count: 24, colors: ['#7794B0'], sizeRange: [0.007, 0.02], opacityRange: [0.55, 1] } satisfies ParticleSpec

/** Light snow behind the start screen. Still when the device asks for less motion. */
function StartSnow({ className = '-z-10' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    canvas.width = canvas.clientWidth
    canvas.height = canvas.clientHeight
    const size = { width: canvas.width, height: canvas.height }
    const field = createParticleField([{ ...START_SNOW, sizeRange: START_SNOW.sizeRange.map((r) => r * Math.max(1, 1000 / size.width)) as [number, number] }]) // flakes keep 10-28 px on phones
    const paint = () => {
      ctx.clearRect(0, 0, size.width, size.height)
      field.draw(ctx, size, 'back')
    }
    paint()
    if (reducedMotion()) return
    let raf = requestAnimationFrame(function tick(now) {
      field.step(now)
      paint()
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} aria-hidden="true" data-season-snow className={`pointer-events-none absolute inset-0 size-full ${className}`} />
}

const BOKEH = [8, 21, 35, 50, 63, 78, 91]

/** Warm light-bulb glow along the preview edge, and a small burgundy bow in the corner. */
function PreviewDecor() {
  const bow = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = bow.current!.getContext('2d')!
    drawBow(ctx, 40, 24, 56)
  }, [])
  return (
    <div aria-hidden="true" data-season-preview className="pointer-events-none absolute inset-0">
      <div className="season-glow absolute inset-0 rounded-md" />
      {['top-1.5', 'bottom-1.5'].flatMap((edge, row) =>
        BOKEH.map((x, i) => (
          <span
            key={`${edge}${x}`}
            className={`season-bokeh absolute rounded-full bg-[#FFD27A] blur-[1.5px] ${edge}`}
            style={{ left: `${x}%`, width: 6 + ((i + row) % 3) * 3, height: 6 + ((i + row) % 3) * 3, animationDelay: `${((i * 3 + row * 2) % 7) * 0.5}s` }}
          />
        )),
      )}
      <canvas ref={bow} width={80} height={56} className="absolute left-1 top-1 w-16" />
    </div>
  )
}

const SPARKLES = [
  { x: 12, y: 18, r: 14 },
  { x: 84, y: 14, r: 18 },
  { x: 24, y: 76, r: 12 },
  { x: 74, y: 70, r: 16 },
  { x: 50, y: 40, r: 10 },
]

/** Gold 4-point stars flash for 600 ms each time `burst` changes. */
function ShutterSparkle({ burst }: { burst: number }) {
  if (burst === 0 || reducedMotion()) return null
  return (
    <div key={burst} aria-hidden="true" data-season-sparkle className="pointer-events-none absolute inset-0">
      {SPARKLES.map((s, i) => (
        <svg key={i} viewBox="0 0 24 24" className="season-sparkle absolute fill-[#D4AF37]" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r * 2, animationDelay: `${i * 60}ms` }}>
          <path d="M12 1.5c.9 5.6 4.9 9.6 10.5 10.5-5.6.9-9.6 4.9-10.5 10.5C11.1 16.9 7.1 12.9 1.5 12 7.1 11.1 11.1 7.1 12 1.5Z" />
        </svg>
      ))}
    </div>
  )
}

/** Season touches. Renders nothing outside the season; `burst` is a counter that bumps at each shot. */
export function SeasonDecor({ place, burst = 0 }: { place: Place; burst?: number }) {
  if (document.documentElement.dataset.season !== 'noel') return null
  if (place === 'start')
    return (
      <>
        <StartSnow />
        <StartDoodles />
        <SleighPass />
      </>
    )
  if (place === 'sleigh') return <SleighPass />
  if (place === 'stage-snow') return <StartSnow className="z-0" />
  if (place === 'preview') return <PreviewDecor />
  return <ShutterSparkle burst={burst} />
}
