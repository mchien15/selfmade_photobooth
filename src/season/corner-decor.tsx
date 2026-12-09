import './field.css'
import bow from './assets/bow-satin.webp'
import mistletoe from './assets/mistletoe.webp'
import wreath from './assets/wreath.webp'
import { currentTheme } from './theme'

/** One real-material detail per flow screen. `stage` (gift) is the bow on a card's top-left corner and needs a `relative` parent; `page` (paper wreath, pine mistletoe) hangs in the page's top-right corner. Decoration only: never takes a click. */
export function CornerDecor({ place }: { place: 'stage' | 'page' }) {
  const theme = currentTheme()
  if (place === 'stage') return theme === 'gift' ? <img src={bow} alt="" aria-hidden="true" data-decor className="corner corner-bow" /> : null
  if (theme === 'paper') return <img src={wreath} alt="" aria-hidden="true" data-decor className="corner corner-wreath" />
  if (theme === 'pine') return <img src={mistletoe} alt="" aria-hidden="true" data-decor className="corner corner-mistletoe" />
  return null
}
