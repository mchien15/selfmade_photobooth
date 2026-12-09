import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

export interface Option {
  id: string
  label: string
  /** Read by screen readers after the label ("3 lần chụp"). */
  hint?: string
  /** Short mark in the card corner, e.g. the shot count. */
  badge?: string
  /** Painted picture of the option, drawn when the card nears the screen. Without it the option is a text pill. */
  thumb?: () => Promise<string>
}

/** Fetches the picture only when the card is close to the visible area. */
function LazyThumb({ load, badge }: { load: () => Promise<string>; badge?: string }) {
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
  return (
    <span ref={box} className="relative grid aspect-[4/5] lg:aspect-square place-items-center overflow-hidden rounded-xl bg-bg">
      {src && <img src={src} alt="" className="max-h-full max-w-full object-contain" />}
      {badge && <span className="absolute bottom-1.5 right-1.5 rounded-full bg-surface px-2 text-xs font-semibold tabular-nums">{badge}</span>}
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
          <label key={o.id} className="relative flex cursor-pointer flex-col gap-2 rounded-[20px] bg-surface p-2 has-checked:bg-rose has-checked:ring-2 has-checked:ring-rose-ring has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-text">
            {input}
            <LazyThumb load={o.thumb} badge={o.badge} />
            <span className="line-clamp-2 px-1 pb-0.5 text-sm font-medium leading-tight">{o.label}</span>
            <span aria-hidden="true" className="absolute right-3.5 top-3.5 hidden size-5 rounded-full bg-cherry peer-checked:block" />
          </label>
        ) : (
          <label key={o.id} className="relative cursor-pointer rounded-full bg-surface px-4 py-2 text-sm has-checked:bg-rose has-checked:ring-1 has-checked:ring-rose-ring has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-text">
            {input}
            {o.label}
          </label>
        )
      })}
    </div>
  )
}
