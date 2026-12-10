import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'

export interface Option {
  id: string
  label: string
  /** Read by screen readers after the label ("3 lần chụp"). */
  hint?: string
  /** Small muted line under the name, e.g. "3 tấm". */
  meta?: string
  /** Painted picture of the option, drawn when the card nears the screen. Without it the option is a text pill. */
  thumb?: () => Promise<string>
  /** Width / height of the picture when it is a whole print (a frame): shown uncropped on the stage. Without it the picture fills the stage. */
  printAspect?: number
}

/** Fetches the picture only when the card is close to the visible area. */
function LazyThumb({ load, printAspect }: { load: () => Promise<string>; printAspect?: number }) {
  const box = useRef<HTMLSpanElement>(null)
  const latest = useRef(load)
  latest.current = load
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let cancelled = false
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        watcher.disconnect()
        latest.current().then(
          (url) => !cancelled && setSrc(url),
          (e) => console.error('thumbnail failed', e),
        )
      },
      { rootMargin: '200px' },
    )
    watcher.observe(box.current!)
    return () => {
      cancelled = true
      watcher.disconnect()
    }
  }, [])
  // The stage is a tinted well, concentric with the card (card 20px - padding 8px). A print is sized by explicit math
  // (78% of the stage, scaled down by its aspect against the stage's), never by max-height on a grid child: Safari and Chrome differ there.
  return (
    <span
      ref={box}
      style={printAspect ? ({ '--print': printAspect } as CSSProperties) : undefined}
      className="relative block aspect-[4/5] [--stage:0.8] lg:aspect-square lg:[--stage:1] overflow-hidden rounded-[10px] bg-[color-mix(in_oklab,var(--color-surface),var(--color-kraft)_12%)] shadow-[inset_0_1px_3px_rgb(110_70_30/0.12)]"
    >
      {src &&
        (printAspect ? (
          <img
            src={src}
            alt=""
            className="absolute left-1/2 top-1/2 w-[calc(78%*min(1,var(--print)/var(--stage)))] -translate-x-1/2 -translate-y-1/2 rounded-[2px] shadow-[0_1px_2px_rgb(0_0_0/0.18),0_6px_14px_-4px_rgb(0_0_0/0.28)]"
          />
        ) : (
          <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ))}
    </span>
  )
}

/** Single choice from native radios (arrow keys and focus come from the browser). Options with a `thumb` are picture cards, the rest are text pills. */
export function OptionList({ options, value, onChange, label, className = 'flex flex-wrap' }: { options: Option[]; value: string; onChange: (id: string) => void; label: string; className?: string }): ReactNode {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className={`gap-2 ${className}`}>
      {options.map((o) => {
        const input = (
          <input
            type="radio"
            name={name}
            checked={o.id === value}
            onChange={() => onChange(o.id)}
            aria-label={o.hint ? `${o.label}, ${o.hint}` : undefined}
            className="peer input-cover"
          />
        )
        return o.thumb ? (
          <label key={o.id} className="relative flex cursor-pointer flex-col gap-2 group rounded-[20px] bg-surface p-2.5 shadow-[0_1px_3px_rgb(0_0_0/0.07)] has-checked:bg-rose has-checked:shadow-none has-checked:ring-[1.5px] has-checked:ring-rose-ring has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-text">
            {input}
            <LazyThumb load={o.thumb} printAspect={o.printAspect} />
            <span className="px-1 pb-0.5 leading-tight">
              <span className="line-clamp-2 text-sm text-muted group-has-checked:font-medium group-has-checked:text-text">{o.label}</span>
              {o.meta && <span className="mt-0.5 block text-xs text-muted">{o.meta}</span>}
            </span>
          </label>
        ) : (
          <label key={o.id} className="relative cursor-pointer rounded-full border border-line bg-surface px-4 py-2 text-sm has-checked:border-rose-ring has-checked:bg-rose has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-text">
            {input}
            {o.label}
          </label>
        )
      })}
    </div>
  )
}
