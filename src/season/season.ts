// Stub, owned by Phase 13: no season ever active, order unchanged.
import type { SeasonId, SeasonPack } from '../contracts'

export function activeSeason(_now: Date, _search: string): SeasonId | null {
  return null
}

export function orderPacks(packs: SeasonPack[], _season: SeasonId | null): SeasonPack[] {
  return packs
}
