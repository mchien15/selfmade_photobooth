import './noel-theme.css'
import { useEffect } from 'react'

/** Pauses all season motion (a flag on <html>) while the tab is hidden. */
export function SeasonLayer() {
  useEffect(() => {
    const sync = () => document.documentElement.toggleAttribute('data-tab-hidden', document.hidden)
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  return null
}
