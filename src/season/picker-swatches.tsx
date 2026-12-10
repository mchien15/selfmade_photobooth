import { useId, type CSSProperties } from 'react'
import type { Theme } from './theme'

type Props = { theme: Theme; selected: boolean; size: number }

/** Material colours per theme: highlight, body, shade, and the thread / emboss colour that reads on them. */
const PAL: Record<Theme, { hi: string; base: string; lo: string; thread: string }> = {
  gift: { hi: '#c4505a', base: '#7c1d27', lo: '#430d14', thread: '#f6ead9' },
  paper: { hi: '#fffbf2', base: '#eee2cc', lo: '#c2ae8d', thread: '#8a2a35' },
  pine: { hi: '#5d8a70', base: '#2f4a3a', lo: '#172a1f', thread: '#f3e7d3' },
}
const HOLES = [[-5, -5], [5, -5], [-5, 5], [5, 5]]

/** Sewn button: domed body, raised rim, dished centre, four holes; the chosen one has two parallel stitches. */
function Button({ theme, selected, size }: Props) {
  const id = useId().replace(/:/g, '')
  const c = PAL[theme]
  return (
    <svg viewBox="-28 -28 56 56" width={size} height={size} aria-hidden="true" className="swatch-svg">
      <defs>
        <radialGradient id={`${id}b`} cx=".36" cy=".3" r=".85">
          <stop offset="0" stopColor={c.hi} />
          <stop offset=".55" stopColor={c.base} />
          <stop offset="1" stopColor={c.lo} />
        </radialGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".45" />
        </linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.lo} stopOpacity=".5" />
          <stop offset="1" stopColor={c.hi} stopOpacity=".35" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle r="22" fill={`url(#${id}b)`} />
      <circle r="21.2" fill="none" stroke={`url(#${id}r)`} strokeWidth="1.6" />
      <circle r="15" fill={`url(#${id}d)`} />
      <circle r="15" fill="none" stroke={c.lo} strokeOpacity=".5" strokeWidth=".9" />
      <ellipse cx="-8" cy="-12" rx="10" ry="4.5" transform="rotate(-35 -8 -12)" fill={`url(#${id}s)`} />
      {HOLES.map(([x, y]) => (
        <g key={`${x}${y}`}>
          <circle cx={x + 0.5} cy={y + 0.7} r="2.7" fill={c.hi} opacity=".5" />
          <circle cx={x} cy={y} r="2.6" fill={c.lo} />
        </g>
      ))}
      {/* Always drawn so a deselected button can fade its thread out; `.on` shows it (see theme-picker.css). Thread ends sink into the hole cores. */}
      <g className={`stitches${selected ? ' on' : ''}`} strokeLinecap="round" fill="none">
        {[-5, 5].map((y, i) => (
          <g key={y} style={{ '--i': i } as CSSProperties}>
            <path className="stitch" pathLength="1" d={`M-5 ${y}H5`} stroke="#000" strokeOpacity=".35" strokeWidth="2.2" transform="translate(.4 .8)" />
            <path className="stitch" pathLength="1" d={`M-5 ${y}H5`} stroke={c.thread} strokeWidth="1.8" />
          </g>
        ))}
        {HOLES.map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" fill={c.lo} />)}
        {selected && <circle className="ring" r="25.5" stroke="currentColor" strokeWidth="1.5" opacity=".85" />}
      </g>
    </svg>
  )
}

export { Button as ThemeSwatch }
