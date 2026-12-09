import { useEffect } from 'react'
import './noel-theme.css'

// Bulb centres inside one 120 px period of the wire drawn in noel-theme.css, and the glow colour behind each.
const BULBS = [
  { x: 30, glow: '#FFD27A' },
  { x: 90, glow: '#F3A0A8' },
]
const PERIOD = 120
const PERIODS = 24 // 2880 px, wider than any screen we target

/** Fairy lights on a wire: the wire and bulbs are a repeating background, the glow behind each bulb twinkles (opacity only). */
export function Garland({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none overflow-hidden ${className}`}>
      <div className="garland-wire absolute inset-0" />
      {Array.from({ length: PERIODS * BULBS.length }, (_, i) => {
        const bulb = BULBS[i % BULBS.length]
        return (
          <span
            key={i}
            className="garland-glow absolute top-[5px] size-[22px] rounded-full"
            style={{ left: Math.floor(i / BULBS.length) * PERIOD + bulb.x - 11, background: `radial-gradient(${bulb.glow}, transparent 65%)`, animationDelay: `${((i * 7) % 11) * -0.4}s` }}
          />
        )
      })}
    </div>
  )
}

/** Season layer shared by every screen: the garland along the top edge, and a flag that pauses all season motion while the tab is hidden. */
export function SeasonLayer({ garland = true }: { garland?: boolean }) {
  useEffect(() => {
    const sync = () => document.documentElement.toggleAttribute('data-tab-hidden', document.hidden)
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  if (!garland || document.documentElement.dataset.season !== 'noel') return null
  return <Garland className="absolute inset-x-0 top-0 z-20 h-[26px]" />
}
