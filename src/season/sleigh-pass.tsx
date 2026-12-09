import { useEffect, useState } from 'react'
import './noel-theme.css'
import { Sleigh, GoldStar } from './doodles'
import { scheduleSleigh } from './sleigh-schedule'

const TRAIL = [8, 7, 6, 5, 4]

/** Santa's sleigh crosses the top of the screen now and then. Never shown when the device asks for less motion. */
export function SleighPass() {
  const [pass, setPass] = useState(0)
  const [flying, setFlying] = useState(false)
  useEffect(
    () =>
      scheduleSleigh(
        () => {
          setPass((n) => n + 1)
          setFlying(true)
        },
        { hidden: () => document.hidden, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches },
      ),
    [],
  )
  if (!flying) return null
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-2 z-30 h-16 overflow-hidden lg:top-3 lg:h-24">
      <div key={pass} className="sleigh-pass absolute left-0 top-0 w-[150px] lg:w-[250px]" onAnimationEnd={() => setFlying(false)}>
        <div className="sleigh-bob">
          <Sleigh className="w-full" />
          {TRAIL.map((size, i) => (
            <GoldStar
              key={i}
              className="garland-glow absolute"
              style={{ width: size * 2, right: `calc(100% + ${i * 13 + 4}px)`, top: `${46 + (i % 2) * 14 - i * 2}%`, animationDelay: `${i * -0.35}s`, opacity: 1 - i * 0.15 }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
