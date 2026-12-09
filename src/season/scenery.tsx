import { useState, type ReactNode } from 'react'
import './noel-theme.css'
import { Bell, Gingerbread, Holly, Ornament, Snowman, Tree } from './doodles'
import { Sparkle } from '../ui/sparkle'

const inSeason = () => document.documentElement.dataset.season === 'noel'

/** A doodle that wiggles once when tapped. Purely decorative: no role and no tab stop. */
export function TapDoodle({ className = '', children }: { className?: string; children: ReactNode }) {
  const [taps, setTaps] = useState(0)
  return (
    <div aria-hidden="true" onClick={() => setTaps((n) => n + 1)} className={`pointer-events-auto cursor-pointer select-none [-webkit-tap-highlight-color:transparent] ${className}`}>
      <div key={taps} className={`origin-bottom ${taps ? 'doodle-wiggle' : ''}`}>
        {children}
      </div>
    </div>
  )
}

/** Doodles for the start screen: in the side margins on wide screens, in the gaps beside the button and panel on phones. */
export function StartDoodles() {
  return (
    <>
      <div className="pointer-events-none absolute inset-0 lg:hidden">
        <TapDoodle className="absolute right-4 top-3"><Ornament className="h-12" /></TapDoodle>
        <TapDoodle className="absolute bottom-5 right-6"><Tree className="h-24" /></TapDoodle>
        <TapDoodle className="absolute bottom-6 right-[5.5rem]"><Gingerbread className="h-16" /></TapDoodle>
      </div>
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden max-xl:hidden">
        <TapDoodle className="absolute bottom-10 left-8"><Tree className="h-36" /></TapDoodle>
        <TapDoodle className="absolute left-12 top-32"><Holly className="w-24" /></TapDoodle>
        <TapDoodle className="absolute right-14 top-6"><Ornament className="h-28" /></TapDoodle>
        <TapDoodle className="absolute right-10 top-[42%]"><Bell className="h-20" /></TapDoodle>
        <TapDoodle className="absolute bottom-10 right-12"><Gingerbread className="h-24" /></TapDoodle>
      </div>
    </>
  )
}

/** Scene behind the strip on review and result: plaid cloth at the bottom, a tree and an ornament hanging from the top edge. `done` (result) adds the snowman; out of season it keeps only the cloth and two stars. */
export function StageScene({ done = false }: { done?: boolean }) {
  if (!inSeason()) {
    if (!done) return null
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="plaid-band absolute inset-x-0 bottom-0 h-[22%]" />
        <Sparkle className="left-[12%] top-[16%] size-4 lg:size-6" />
        <Sparkle className="right-[10%] top-[30%] size-3 lg:size-5" />
      </div>
    )
  }
  return (
    <div aria-hidden="true" data-season-stage className="pointer-events-none absolute inset-0">
      <div className="plaid-band absolute inset-x-0 bottom-0 h-[22%]" />
      <TapDoodle className="absolute bottom-2 left-3 lg:bottom-4 lg:left-6"><Tree className="h-16 lg:h-32" /></TapDoodle>
      <TapDoodle className="absolute right-4 top-0 lg:right-10"><Ornament className="h-14 lg:h-24" /></TapDoodle>
      {done ? (
        <TapDoodle className="stage-peek absolute -bottom-1 right-2 lg:bottom-0 lg:right-6"><Snowman className="h-16 lg:h-32" /></TapDoodle>
      ) : (
        <TapDoodle className="absolute bottom-3 right-3 lg:right-8"><Holly className="w-14 lg:w-24" /></TapDoodle>
      )}
    </div>
  )
}
