import type { SeasonId, SeasonPack } from '../contracts'

/** Noel runs 1 Dec to 6 Jan in the device's local time; `?season=noel|none` forces it on or off. */
export function activeSeason(now: Date, search: string): SeasonId | null {
  const forced = new URLSearchParams(search).get('season')
  if (forced === 'noel') return 'noel'
  if (forced === 'none') return null
  const month = now.getMonth()
  return month === 11 || (month === 0 && now.getDate() <= 6) ? 'noel' : null
}

/** In season, that season's packs go first; seasonal packs of another or no active season go last. Sort is stable. */
export function orderPacks(packs: SeasonPack[], season: SeasonId | null): SeasonPack[] {
  const rank = (p: SeasonPack) => (!p.season ? 1 : p.season === season ? 0 : 2)
  return [...packs].sort((a, b) => rank(a) - rank(b))
}
