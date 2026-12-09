import type { CSSProperties, ReactNode } from 'react'
import { Sparkle } from './sparkle'
import { WaxSeal } from './wax-seal'

const OUT = 0.2 // sleeve height below the strip, as a share of the strip height
const TUCK = 0.04 // how far the strip's foot slips behind the sleeve front

/** Sleeve width as a share of the strip width: 140%, wider for a narrow strip so the seal and stamp both fit. */
const sleeveWidth = (aspect: number) => Math.max(140, 65 / aspect)

const pad = (n: number) => String(n).padStart(2, '0')
export const stampText = (d: Date) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`

/** The print stands in a kraft sleeve with its foot tucked in. `rise` slides it up out of the sleeve once. */
export function StripSleeve({ aspect, date, rise, children }: { aspect: number; date: Date; rise: boolean; children: ReactNode }) {
  const width = sleeveWidth(aspect)
  const place = { left: `${(100 - width) / 2}%`, width: `${width}%`, top: `${(1 - TUCK) * 100}%`, height: `${(OUT + TUCK) * 100}%` }
  return (
    <div style={{ '--aspect': aspect / (1 + OUT) } as CSSProperties} className="preview-frame relative">
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <clipPath id="sleeve-notch" clipPathUnits="objectBoundingBox">
          <path d="M0 0H.3C.37 0 .39 .35 .5 .35S.63 0 .7 0H1V1H0Z" />
        </clipPath>
      </svg>
      <div className="relative" style={{ aspectRatio: aspect }}>
        <div aria-hidden="true" className="kraft-dark absolute z-0 rounded-b-md" style={place} />
        <div className="relative z-10 size-full overflow-hidden rounded-sm [filter:drop-shadow(0_6px_8px_rgb(59_42_38/0.25))]">
          <div className={`relative size-full overflow-hidden rounded-sm bg-surface ${rise ? 'sleeve-rise' : ''}`}>{children}</div>
        </div>
        <div
          aria-hidden="true"
          className="kraft pointer-events-none absolute z-20 rounded-b-md [clip-path:url(#sleeve-notch)]"
          style={place}
        >
          <span className="absolute inset-x-2 bottom-1.5 border-b-[1.5px] border-dashed border-text/25" />
          <WaxSeal className="absolute bottom-[14%] left-[9%] h-[50%] drop-shadow" />
          <span className="absolute bottom-[22%] right-[8%] -rotate-6 rounded-[3px] border-2 border-double border-rose-ring px-1.5 py-px font-display text-[9px] font-semibold tracking-[0.12em] text-rose-ring/90 lg:text-[11px]">
            {stampText(date)}
          </span>
        </div>
      </div>
      <Sparkle className="-right-4 top-1/4 size-5 lg:-right-6 lg:size-6" />
      <Sparkle className="-left-4 top-[55%] size-4 lg:-left-6 lg:size-5" />
    </div>
  )
}
