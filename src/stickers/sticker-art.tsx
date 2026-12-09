import { useEffect, useRef } from 'react'
import { paintSticker, type StickerDef } from './sticker-catalog'
import { loadAppFonts } from '../content/fonts'

const ART_WIDTH = 256

/** One sticker on a canvas; CSS sets the displayed size. */
export function StickerArt({ def, className, onError }: { def: StickerDef; className?: string; onError?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const height = Math.round(ART_WIDTH / def.aspect)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    let cancelled = false
    ;(async () => {
      await loadAppFonts()
      if (cancelled) return
      ctx.clearRect(0, 0, ART_WIDTH, height)
      ctx.save()
      ctx.translate(ART_WIDTH / 2, height / 2)
      await paintSticker(ctx, def, ART_WIDTH)
      ctx.restore()
    })().catch(() => onError?.())
    return () => {
      cancelled = true
    }
  }, [def, height, onError])
  return <canvas ref={ref} width={ART_WIDTH} height={height} aria-hidden className={className} />
}
