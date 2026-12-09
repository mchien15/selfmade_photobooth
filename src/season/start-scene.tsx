import { useMemo, type CSSProperties, type ReactNode } from 'react'
import './start-scene.css'
import { WaxSeal } from '../ui/wax-seal'
import type { Theme } from './theme'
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

/** Noel start screen. `strip` is the sample strip (a box sized by --u); the theme picks the background, decor and motion. */
export function StartScene({ theme, strip, onStart }: { theme: Theme; strip: ReactNode; onStart: () => void }) {
  const { bokeh, glints, flakes } = useMemo(() => ambient(theme), [theme])
  const stripWrap = (
    <div className="strip-wrap">
      {strip}
      {theme === 'gift' && <div className="strip-ext" />}
    </div>
  )
  return (
    <main className="scene" data-theme={theme}>
      {theme === 'pine' && <div className="scene-stripes" />}
      <div className="scene-grain" />
      <div className="scene-light" />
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
      <p className="scene-brand"><WaxSeal />mai’s corner</p>
      <div className="scene-hero">
        <p className="scene-rule">Wishing you a</p>
        <h1 aria-label="Merry Christmas" className="scene-title">
          {theme === 'pine' ? (
            <>
              <span><i>M</i>erry</span>
              <span><i>C</i>hristmas</span>
            </>
          ) : (
            <>
              <span>Merry</span>
              <span>Christmas</span>
            </>
          )}
        </h1>
        <p className="scene-rule">&amp; a happy new year</p>
        <button type="button" onClick={onStart} className="scene-cta">Bắt đầu chụp</button>
      </div>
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
