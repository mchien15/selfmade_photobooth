import { useMemo, type CSSProperties, type ReactNode } from 'react'
import './field.css'
import './scene.css'
import { WaxSeal } from '../ui/wax-seal'
import type { Theme } from './theme'
import { ThemePicker } from './theme-picker'
import bow from './assets/bow-satin.webp'
import mistletoe from './assets/mistletoe.webp'
import ribbonH from './assets/ribbon-h.webp'
import ribbonV from './assets/ribbon-v.webp'
import sprig from './assets/sprig.webp'
import wreath from './assets/wreath.webp'

// Glint positions (% of the screen) per theme: around the strip and the edges.
const GLINTS: Record<Theme, number[][]> = {
  gift: [[59, 30], [73, 26], [69, 64], [90, 18], [96, 52], [44, 12], [8, 88], [33, 86], [80, 92], [62, 12]],
  paper: [[55, 14], [83, 20], [86, 62], [54, 84], [92, 88], [40, 10], [8, 86], [30, 90], [70, 6], [95, 40]],
  pine: [[60, 22], [76, 30], [74, 76], [88, 14], [94, 58], [45, 10], [10, 14], [36, 88], [86, 90], [64, 92]],
}
const SNOW: Record<Theme, { count: number; alpha: [number, number]; size: [number, number] }> = {
  gift: { count: 26, alpha: [0.45, 0.8], size: [2.2, 4.2] },
  paper: { count: 34, alpha: [0.85, 1], size: [3, 5] },
  pine: { count: 26, alpha: [0.4, 0.75], size: [2.2, 4.2] },
}

type Vars = CSSProperties & Record<`--${string}`, string | number>

/** Same look on every load: the random numbers come from a fixed seed per theme. */
function ambient(theme: Theme) {
  let seed = 7 * (['gift', 'paper', 'pine'].indexOf(theme) + 1)
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const r = (a: number, b: number) => a + rnd() * (b - a)
  const bokeh: Vars[] = Array.from({ length: theme === 'paper' ? 0 : 10 }, () => {
    const z = r(26, 84)
    // Keep clear of the lockup on every size: upper part of the screen only (phone lockup starts at ~54%); left of the strip only near the top edge (laptop lockup is in the left half).
    const x = r(0, 100)
    const y = x < 55 ? r(-4, 6) : r(-4, 38)
    return { left: `${x}%`, top: `${y}%`, width: `calc(${z} * var(--u))`, height: `calc(${z} * var(--u))`, '--a': r(0.5, 1), '--b': `${r(1.5, 4.5)}px`, '--d': `${r(10, 18)}s`, '--delay': `${-r(0, 18)}s`, '--dx': `${r(-40, 40)}px`, '--dy': `${r(-30, 30)}px` }
  })
  const glints: Vars[] = GLINTS[theme].map(([x, y], i) => ({ left: `${x}%`, top: `${y}%`, '--s': `calc(${r(10, 20)} * var(--u))`, '--d': `${r(5, 8.5)}s`, '--delay': `${-((i * 1.37) % 8)}s` }))
  const { count, alpha, size } = SNOW[theme]
  const flakes: Vars[] = Array.from({ length: count }, (_, i) => {
    const big = i % 7 === 0
    const z = big ? r(6, 9) : r(...size)
    return { left: `${r(0, 100)}%`, width: `calc(${z} * var(--u))`, height: `calc(${z} * var(--u))`, opacity: big ? 0.35 : r(...alpha), filter: big ? 'blur(2px)' : undefined, '--d': `${big ? r(10, 14) : r(15, 24)}s`, '--delay': `${-r(0, 24)}s`, '--dx': `${r(-50, 50)}px`, '--y': `${r(0, 100)}%` }
  })
  return { bokeh, glints, flakes }
}

const Deco = ({ src, className }: { src: string; className: string }) => <img src={src} alt="" data-decor className={`deco ${className}`} />

/** Noel scene shared by start and result: field, strip, theme decor, ambient motion. `strip` fills a box of `aspect` (width / height); `children` is the lockup beside or below it. `ready` (default true) lets the paper theme print the strip out of its slot. */
export function Scene({ theme, strip, aspect, tail = false, ready = true, fullPicker = false, className = '', children }: { theme: Theme; strip: ReactNode; aspect: number; tail?: boolean; ready?: boolean; fullPicker?: boolean; className?: string; children: ReactNode }) {
  const { bokeh, glints, flakes } = useMemo(() => ambient(theme), [theme])
  const stripWrap = (
    <div className="strip-wrap" data-ready={ready || undefined}>
      {strip}
      {tail && theme === 'gift' && <div className="strip-ext" />}
    </div>
  )
  return (
    <main className={`scene field ${className}`} data-theme={theme} style={{ '--ar': aspect } as Vars}>
      {bokeh.map((style, i) => <div key={i} className="bokeh" style={style} />)}
      {theme === 'gift' && (
        <>
          <div className="band band-v" data-decor style={{ backgroundImage: `url(${ribbonV})` }} />
          <div className="band band-h" data-decor style={{ backgroundImage: `url(${ribbonH})` }} />
        </>
      )}
      {theme === 'paper' ? (
        <div className="card">
          <div className="card-slot" />
          <div className="card-clip">{stripWrap}</div>
        </div>
      ) : (
        stripWrap
      )}
      {theme === 'gift' && (
        <>
          <Deco src={bow} className="deco-bow" />
          <Deco src={sprig} className="deco-sprig" />
        </>
      )}
      {theme === 'paper' && <Deco src={wreath} className="deco-wreath" />}
      {theme === 'pine' && <Deco src={mistletoe} className="deco-mistletoe" />}
      <div className="scene-brand"><WaxSeal />mai’s corner{!fullPicker && <ThemePicker compact className="max-lg:basis-full max-lg:-ml-2.5 max-lg:items-start" />}</div>
      <div className="scene-hero">{children}</div>
      <div aria-hidden="true" data-season-snow className="pointer-events-none absolute inset-0">
        {flakes.map((style, i) => <div key={i} className="flake" style={style} />)}
      </div>
      {glints.map((style, i) => (
        <svg key={i} aria-hidden="true" viewBox="0 0 22 22" className="glint" style={style}>
          <path d="M11 0 L12.2 9.8 L22 11 L12.2 12.2 L11 22 L9.8 12.2 L0 11 L9.8 9.8 Z" />
        </svg>
      ))}
    </main>
  )
}
