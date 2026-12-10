import './theme-picker.css'
import { useEffect, useState, type CSSProperties } from 'react'
import { ThemeSwatch } from './picker-swatches'
import { THEME_NAMES, THEMES, useTheme } from './theme'

const SEEN_KEY = 'mai-theme-hint-seen'
const PLAY_MS = 1150
const FIRST_MS = 1200 // after the strip has faded in
const REST_MS = 5500

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const wasSeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

/** Loops the invitation (the buttons lift in turn; every second cycle the chosen one's stitches are sewn again; play, rest, play) while `active`; stops for good after a tap, pauses while the pointer or focus is in the picker or the tab is hidden. Returns the play counter (undefined while resting). */
function useHint(active: boolean, paused: boolean, seen: boolean) {
  const [cycle, setCycle] = useState(0)
  const [playing, setPlaying] = useState(false)
  const on = active && !paused && !seen && !reduced()
  useEffect(() => {
    if (!on) return setPlaying(false)
    const t = setTimeout(
      () => {
        if (!playing) setCycle((c) => c + 1)
        setPlaying(!playing)
      },
      playing ? PLAY_MS : cycle === 0 ? FIRST_MS : REST_MS,
    )
    return () => clearTimeout(t)
  }, [on, playing, cycle])
  return { playing: on && playing, redraw: on && playing && cycle % 2 === 0 }
}

/** Radiogroup "Màu giao diện": each name is the radio label and the hover title. Full: big swatches. Compact: small swatches for the header. `hint` (start screen only) loops a subtle invitation. Renders nothing outside Noel. */
export function ThemePicker({ compact = false, hint = false, className = '' }: { compact?: boolean; hint?: boolean; className?: string }) {
  const { theme, setTheme } = useTheme()
  const [touched, setTouched] = useState(false)
  const [seen, setSeen] = useState(wasSeen)
  const [pointerIn, setPointerIn] = useState(false)
  const [focusIn, setFocusIn] = useState(false)
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  const { playing, redraw } = useHint(hint, pointerIn || focusIn || hidden, seen)
  if (!theme) return null
  const choose = (t: (typeof THEMES)[number], from: HTMLElement) => {
    setTouched(true)
    setSeen(true)
    try {
      localStorage.setItem(SEEN_KEY, '1')
    } catch {
      /* hint just plays again next visit */
    }
    setTheme(t, from)
  }
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div
        role="radiogroup"
        aria-label="Màu giao diện"
        className="flex items-center"
        data-anim={touched || undefined}
        data-play={playing || undefined}
        data-redraw={redraw || undefined}
        onPointerEnter={() => setPointerIn(true)}
        onPointerLeave={() => setPointerIn(false)}
        onFocus={() => setFocusIn(true)}
        onBlur={() => setFocusIn(false)}
      >
        {THEMES.map((t, n) => (
          <label
            key={t}
            title={THEME_NAMES[t]}
            style={{ '--n': n } as CSSProperties}
            className={`group relative grid cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[-4px] has-[:focus-visible]:outline-current ${compact ? '-my-2.5 size-11' : 'h-14 w-[3.75rem]'}`}
          >
            <input type="radio" name="theme" value={t} checked={t === theme} onChange={(e) => choose(t, e.currentTarget.parentElement!)} className="peer sr-only" aria-label={THEME_NAMES[t]} />
            <span className={`grid place-items-center transition duration-200 ease-out motion-reduce:transition-none peer-checked:scale-110 ${t === theme ? '' : 'brightness-90 group-hover:brightness-100'}`}>
              <ThemeSwatch theme={t} selected={t === theme} size={compact ? 22 : 44} />
            </span>
          </label>
        ))}
      </div>
    </div>
  )
}
