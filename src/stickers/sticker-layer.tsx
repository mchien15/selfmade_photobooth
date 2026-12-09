// Stub, owned by Phase 15: renders nothing.
import type { PlacedSticker, Size } from '../contracts'

export interface StickerLayerProps {
  sheetSize: Size
  stickers: PlacedSticker[]
  onChange: (stickers: PlacedSticker[]) => void
}

export function StickerLayer(_props: StickerLayerProps) {
  return null
}
