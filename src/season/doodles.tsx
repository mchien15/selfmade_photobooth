import type { ReactNode } from 'react'

/** Hand-drawn Christmas line art: cocoa lines, small burgundy and gold accents. Decoration only, so all are aria-hidden. */
const COCOA = '#3b2a26'
const WINE = '#6b1a1e'
const GOLD = '#b8902f'
const PAPER = '#fffaf5'
const SPARKLE = 'M0-7C.6-2 2-.6 7 0 2 .6.6 2 0 7-.6 2-2 .6-7 0-2-.6-.6-2 0-7Z'

function Art({ box, className, children }: { box: string; className?: string; children: ReactNode }) {
  return (
    <svg viewBox={box} aria-hidden="true" className={className} fill="none" stroke={COCOA} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

type Props = { className?: string }

export const Tree = ({ className }: Props) => (
  <Art box="0 0 80 104" className={className}>
    <g transform="translate(0 6)">
      <path fill={PAPER} strokeWidth="2.3" d="M40 9C37 17 29 27 25 33c3 0 5 0 7-1-6 10-13 18-17 25 3 0 6 0 9-1C18 66 11 75 7 84c18 3 49 3 66-1-5-8-11-17-17-27 3 1 6 1 9 1-4-7-11-15-17-25 2 1 4 1 7 1-4-6-12-16-15-24Z" />
      <path fill={PAPER} strokeWidth="2.5" d="M34 85c0 5 0 8-1 11 5 1 10 1 14 0-1-3-1-6-1-11" />
      <path stroke={WINE} strokeWidth="2.2" strokeDasharray="0.5 4.6" d="M25 46q15 8 30-1M17 68q23 10 46-1" />
      <circle cx="31" cy="62" r="3" fill={WINE} stroke="none" />
      <circle cx="50" cy="74" r="3.2" fill={WINE} stroke="none" />
      <circle cx="38" cy="40" r="2.5" fill={GOLD} stroke="none" />
      <circle cx="47" cy="58" r="2.4" fill={GOLD} stroke="none" />
      <path d="M40 2l1.7 5.3L47 9l-5.300 1.700L40 16l-1.700-5.300L33 9l5.300-1.700Z" fill={GOLD} stroke="none" transform="translate(0 -2)" />
    </g>
  </Art>
)

export const Gingerbread = ({ className }: Props) => (
  <Art box="0 0 60 80" className={className}>
    <path fill="#e9cfa8" strokeWidth="2.2" d="M30 6c6 0 10 4 10 10 0 3-1 5-3 7 7 0 14 1 17 6 2 4 0 8-3 9-3 1-7 0-12-2l1 8c4 4 6 10 6 15 0 5-3 8-8 7-5-1-8-6-9-10-1 4-4 9-9 10-5 1-8-2-8-7 0-5 2-11 6-15l1-8c-5 2-9 3-12 2-3-1-5-5-3-9 3-5 10-6 17-6-2-2-3-4-3-7 0-6 4-10 10-10Z" />
    <circle cx="26" cy="15" r="1.4" fill={COCOA} stroke="none" />
    <circle cx="34" cy="15" r="1.4" fill={COCOA} stroke="none" />
    <path strokeWidth="1.6" d="M26.500 20q3.500 3 7 0" />
    <path stroke={WINE} strokeWidth="3" d="M22 26q8 5 16 0" />
    <path stroke={WINE} strokeWidth="2.2" d="M30 27l-3 3m3-3l3 3" />
    <circle cx="30" cy="38" r="2.100" fill={WINE} stroke="none" />
    <circle cx="30" cy="46" r="2.100" fill={GOLD} stroke="none" />
    <path stroke={GOLD} strokeWidth="1.800" strokeDasharray="0.5 3.600" d="M7 32q4-1 8 0M45 32q4-1 8 0M17 66q3 1 6 0M37 66q3 1 6 0" />
  </Art>
)

export const Bell = ({ className }: Props) => (
  <Art box="0 0 70 90" className={className}>
    <path fill={PAPER} strokeWidth="2.300" d="M35 18c-12 0-16 11-16 22 0 13-5 19-11 25-1 2 0 3 2 3h50c2 0 3-1 2-3-6-6-11-12-11-25 0-11-4-22-16-22Z" />
    <path strokeWidth="1.600" d="M12 62q23 5 46 0" />
    <path stroke={GOLD} strokeWidth="1.800" d="M26 32q-3 9-2 18" />
    <circle cx="35" cy="73" r="4.500" fill={GOLD} stroke="none" />
    <path fill={WINE} stroke={WINE} strokeWidth="1.500" d="M35 15C26 5 17 6 19 13c2 6 11 4 16 2Zm0 0c9-10 18-9 16-2-2 6-11 4-16 2Z" />
    <path stroke={WINE} strokeWidth="2.200" d="M33 17c-2 6-5 8-9 9m13-9c2 6 5 8 9 9" />
    <circle cx="35" cy="15" r="3" fill={WINE} stroke="none" />
  </Art>
)

const Leaf = ({ transform }: { transform: string }) => (
  <g transform={transform}>
    <path fill={PAPER} strokeWidth="2" d="M0 0L6-6Q9-5 11-8L15-11 17-7 22-11 25-7 31-9 32-4 40 0 32 4 31 9 25 7 22 11 17 7 15 11 11 8Q9 5 6 6Z" />
    <path strokeWidth="1.500" d="M3 0h32" />
  </g>
)

export const Holly = ({ className }: Props) => (
  <Art box="0 0 92 56" className={className}>
    <Leaf transform="translate(46 38) rotate(-30)" />
    <Leaf transform="translate(46 38) rotate(-150) scale(1 -1)" />
    <g fill={WINE} stroke={WINE} strokeWidth="1.500">
      <circle cx="46" cy="40" r="4.500" />
      <circle cx="40" cy="46" r="4.200" />
      <circle cx="51" cy="47" r="4.200" />
    </g>
    <g fill={PAPER} stroke="none">
      <circle cx="44.600" cy="38.600" r="1.100" />
      <circle cx="38.800" cy="44.800" r="1" />
      <circle cx="49.800" cy="45.800" r="1" />
    </g>
  </Art>
)

export const Ornament = ({ className }: Props) => (
  <Art box="0 0 56 92" className={className}>
    <path strokeWidth="1.600" d="M28 0v15" />
    <path fill={GOLD} stroke={GOLD} strokeWidth="1.500" d="M22 15h12v7H22Z" />
    <circle cx="28" cy="55" r="26" fill={PAPER} strokeWidth="2.300" />
    <path stroke={WINE} strokeWidth="2.500" d="M4 50q24 9 48 0M3 61q25 12 50 0" />
    <path stroke={GOLD} strokeWidth="1.800" strokeDasharray="0.5 4" d="M5 56q23 10 46 0" />
    <path stroke={GOLD} strokeWidth="1.800" d="M14 41q2-6 8-8" />
  </Art>
)

export const Snowman = ({ className }: Props) => (
  <Art box="0 0 84 112" className={className}>
    <path strokeWidth="2.200" d="M25 53L8 43m4 2L8 39m4 6L5 46M59 53l17-9m-4 1l5-6m-5 6l7 2" />
    <circle cx="42" cy="86" r="22" fill={PAPER} strokeWidth="2.300" />
    <circle cx="42" cy="54" r="17" fill={PAPER} strokeWidth="2.200" />
    <circle cx="42" cy="29" r="13" fill={PAPER} strokeWidth="2.100" />
    <path fill={WINE} stroke={WINE} strokeWidth="1.600" d="M31 19l1-13h20l1 13Z" />
    <path strokeWidth="2.200" d="M25 20h34" />
    <path stroke={GOLD} strokeWidth="2.500" d="M31.500 15h21" />
    <circle cx="37" cy="28" r="1.500" fill={COCOA} stroke="none" />
    <circle cx="47" cy="28" r="1.500" fill={COCOA} stroke="none" />
    <path fill={GOLD} stroke={GOLD} strokeWidth="1.200" d="M42 31l10 2-10 3Z" />
    <path stroke={WINE} strokeWidth="1.500" strokeDasharray="0.1 3.200" d="M36 36q6 4 12 0" />
    <path stroke={WINE} strokeWidth="4" d="M30 41q12 6 24 0" />
    <path stroke={WINE} strokeWidth="4" d="M49 44q5 10 0 17" />
    <circle cx="42" cy="53" r="1.800" fill={COCOA} stroke="none" />
    <circle cx="42" cy="62" r="1.800" fill={COCOA} stroke="none" />
  </Art>
)

const Reindeer = ({ transform }: { transform: string }) => (
  <g transform={transform}>
    <path strokeWidth="1.800" d="M10 38L2 50l4 3M18 41l-3 11 5 1M44 40l9 10 5-2M38 41l6 10 5-1" />
    <path fill={PAPER} strokeWidth="2.200" d="M8 30c0-8 12-10 24-9 12 1 18 3 20 9 0 8-8 10-20 10S8 38 8 30Z" />
    <path fill={PAPER} strokeWidth="2.200" d="M48 25c3-8 5-12 9-15 4-1 9 2 9 7 0 3-3 4-5 4-2 2-4 6-6 10" />
    <path strokeWidth="1.800" d="M57 10l-4-6 7 3M58 9c0-6-2-10-6-13m3 8c-4-1-6 1-8 1m14 0c2-3 5-4 7-6" />
    <circle cx="61" cy="13" r="1.400" fill={COCOA} stroke="none" />
    <circle cx="65.500" cy="16" r="2.600" fill={WINE} stroke={WINE} strokeWidth="1" />
    <path strokeWidth="1.800" d="M8 28q-5-3-4-8" />
    <path stroke={WINE} strokeWidth="2.200" d="M46 25q-3 8-5 15" />
    <circle cx="47" cy="30" r="2" fill={GOLD} stroke="none" />
  </g>
)

/** Santa in a sleigh behind two reindeer, flying to the right. */
export const Sleigh = ({ className }: Props) => (
  <Art box="0 -6 345 106" className={className}>
    <path stroke={WINE} strokeWidth="1.400" strokeDasharray="1 3" d="M84 50C120 38 150 50 190 42M92 62C130 66 160 50 190 46M240 44C250 42 256 40 268 38" />
    <Reindeer transform="translate(268 18)" />
    <Reindeer transform="translate(190 26) scale(.94)" />
    <g transform="translate(4 20) scale(.8)">
      <path fill={PAPER} strokeWidth="2.200" d="M26 46c-8-6-8-22 2-26 8-3 16 2 16 12 0 6-2 11-4 14Z" />
      <path stroke={WINE} strokeWidth="2.200" d="M28 22q8 4 14 1M30 21q-4-5-9-4m9 4q2-6 8-6" />
      <path fill={PAPER} strokeWidth="2.100" d="M58 44c0-12 6-18 13-18 5 0 8 3 8 8-1 7-4 10-8 10Z" />
      <path fill={WINE} stroke={WINE} strokeWidth="1.500" d="M59 33c1-8 9-11 18-6-2 2-5 4-8 5Z" />
      <circle cx="80" cy="29" r="3.200" fill={PAPER} strokeWidth="1.600" />
      <path strokeWidth="1.800" d="M60 40c0 8 6 10 14 3" />
      <circle cx="68" cy="35" r="1.200" fill={COCOA} stroke="none" />
      <path fill={PAPER} strokeWidth="2.200" d="M16 44C16 60 22 68 36 70h66c14 0 22-8 26-26-10 5-20 5-28 1H30c-6 0-10-2-14-1Z" />
      <path fill={WINE} stroke="none" d="M19 54c4 10 9 14 17 14h66c9 0 16-4 21-12-10 4-14 3-22 2H30c-5 0-8-2-11-4Z" />
      <path stroke={GOLD} strokeWidth="1.800" d="M24 50q40 4 90-1" />
      <path strokeWidth="2.300" d="M8 84h104c12 0 18-6 18-14M34 70v14M92 70v14" />
    </g>
  </Art>
)

/** A four-point star in the gold accent, for the sleigh's trail. */
export const GoldStar = ({ className, style }: Props & { style?: React.CSSProperties }) => (
  <svg viewBox="-8 -8 16 16" aria-hidden="true" className={className} style={style}>
    <path d={SPARKLE} fill={GOLD} />
  </svg>
)
